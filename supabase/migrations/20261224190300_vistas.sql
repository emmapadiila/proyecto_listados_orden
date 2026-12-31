-- Saldos calculados: no se guardan, así que no pueden desfasarse.
-- security_invoker aplica las políticas RLS de quien consulta.

create view public.saldos_registros with (security_invoker = true) as
select
  r.id as registro_id,
  r.espacio_id,
  r.listado_id,
  r.cliente_id,
  l.clase,
  t.total,
  p.pagado,
  t.total - p.pagado as debe,
  case
    when p.pagado = 0 then 'pendiente'
    when p.pagado < t.total then 'parcial'
    else 'pagado'
  end as estado_pago
from public.registros r
join public.listados l on l.id = r.listado_id
cross join lateral (
  select coalesce(sum(monto), 0)::bigint as total
  from public.productos where registro_id = r.id
) t
cross join lateral (
  select coalesce(sum(monto), 0)::bigint as pagado
  from public.pagos where registro_id = r.id and anulado_en is null
) p;

-- Dónde está el dinero de cada pago vigente: confirmado + por_confirmar + sin_entregar = monto.
create view public.dinero_pagos with (security_invoker = true) as
select
  u.*,
  u.monto - u.confirmado - u.sin_entregar as por_confirmar,
  case
    when u.confirmado = u.monto then 'confirmado'
    when u.sin_entregar = u.monto then 'sin_entregar'
    when u.confirmado = 0 and u.sin_entregar = 0 then 'por_confirmar'
    else 'parcial'
  end as estado_entrega
from (
  select
    p.id as pago_id,
    p.espacio_id,
    p.registro_id,
    p.receptor_id,
    p.fecha,
    p.monto,
    case when p.rol_receptor = 'Administrador' then p.monto else c.total end as confirmado,
    case
      when p.rol_receptor = 'Administrador' then 0
      else p.monto - e.total - c.directo
    end as sin_entregar
  from public.pagos p
  cross join lateral (
    select coalesce(sum(ep.monto), 0)::bigint as total
    from public.entrega_partidas ep
    join public.entregas en on en.id = ep.entrega_id
    where ep.pago_id = p.id and en.anulado_en is null
  ) e
  cross join lateral (
    select
      coalesce(sum(cp.monto), 0)::bigint as total,
      coalesce(sum(cp.monto) filter (where cp.entrega_id is null), 0)::bigint as directo
    from public.confirmacion_partidas cp
    where cp.pago_id = p.id
  ) c
  where p.anulado_en is null
) u;

create view public.estado_entregas with (security_invoker = true) as
select
  e.id as entrega_id,
  e.espacio_id,
  e.fecha,
  e.registrado_por,
  t.total,
  c.confirmado,
  case
    when e.anulado_en is not null then 'anulada'
    when c.confirmado = 0 then 'reportada'
    when c.confirmado < t.total then 'parcial'
    else 'confirmada'
  end as estado
from public.entregas e
cross join lateral (
  select coalesce(sum(monto), 0)::bigint as total
  from public.entrega_partidas where entrega_id = e.id
) t
cross join lateral (
  select coalesce(sum(monto), 0)::bigint as confirmado
  from public.confirmacion_partidas where entrega_id = e.id
) c;

create view public.resumen_listados with (security_invoker = true) as
select
  l.id as listado_id,
  l.espacio_id,
  l.clase,
  s.personas,
  s.total,
  s.pagado,
  s.total - s.pagado as debe,
  d.confirmado,
  d.por_confirmar,
  d.sin_entregar
from public.listados l
cross join lateral (
  select
    count(*)::integer as personas,
    coalesce(sum(total), 0)::bigint as total,
    coalesce(sum(pagado), 0)::bigint as pagado
  from public.saldos_registros where listado_id = l.id
) s
cross join lateral (
  select
    coalesce(sum(dp.confirmado), 0)::bigint as confirmado,
    coalesce(sum(dp.por_confirmar), 0)::bigint as por_confirmar,
    coalesce(sum(dp.sin_entregar), 0)::bigint as sin_entregar
  from public.registros r
  join public.dinero_pagos dp on dp.registro_id = r.id
  where r.listado_id = l.id
) d;

-- Ingresos y gastos del negocio. Las entregas internas no aparecen: moverían
-- dinero ya contado. Tampoco los préstamos: recuperar lo prestado no es ingreso.
create view public.flujo_caja with (security_invoker = true) as
select
  p.id,
  p.espacio_id,
  case p.tipo when 'completo' then 'venta' else 'abono' end as tipo,
  c.nombre as titulo,
  p.monto,
  p.fecha,
  r.listado_id,
  p.registro_id
from public.pagos p
join public.registros r on r.id = p.registro_id
join public.listados l on l.id = r.listado_id
join public.clientes c on c.id = r.cliente_id
where l.clase = 'venta' and p.anulado_en is null
union all
select m.id, m.espacio_id, m.tipo::text, m.titulo, m.monto, m.fecha, null, null
from public.movimientos m
where m.anulado_en is null;
