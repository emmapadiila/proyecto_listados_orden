-- Archivar listados, fecha de devolución de préstamos, ajustes de pagos confirmados
-- y protección general contra solicitudes repetidas.

-- Solicitudes repetidas -----------------------------------------------------
-- Cada formulario envía una clave. La segunda solicitud con la misma clave, aunque llegue
-- a la vez, espera a la primera y recibe su resultado en lugar de repetir el trabajo.

create table privado.operaciones (
  usuario_id uuid not null,
  clave uuid not null,
  accion text not null,
  huella text not null,
  resultado uuid,
  creado_en timestamptz not null default now(),
  primary key (usuario_id, clave)
);
alter table privado.operaciones enable row level security;

-- Devuelve null si la clave es nueva, o el resultado guardado si ya se usó.
create function privado.reservar_operacion(p_clave uuid, p_accion text, p_contenido jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := (select auth.uid());
  v_huella text := encode(sha256(convert_to(p_contenido::text, 'UTF8')), 'hex');
  v_previa privado.operaciones;
begin
  if v_usuario is null then
    raise exception 'Inicia sesión para continuar.' using errcode = '42501';
  end if;
  if p_clave is null then
    raise exception 'Falta la clave que evita solicitudes duplicadas.' using errcode = '22023';
  end if;
  insert into privado.operaciones (usuario_id, clave, accion, huella)
  values (v_usuario, p_clave, p_accion, v_huella)
  on conflict do nothing;
  if found then
    return null;
  end if;
  select * into strict v_previa from privado.operaciones
  where usuario_id = v_usuario and clave = p_clave;
  if v_previa.accion <> p_accion or v_previa.huella <> v_huella then
    raise exception 'La clave ya se usó en otra solicitud.' using errcode = '23505';
  end if;
  return v_previa.resultado;
end;
$$;

create function privado.terminar_operacion(p_clave uuid, p_resultado uuid)
returns uuid
language sql
security definer
set search_path = ''
as $$
  update privado.operaciones set resultado = p_resultado
  where usuario_id = (select auth.uid()) and clave = p_clave
  returning resultado;
$$;

-- Archivar ------------------------------------------------------------------

alter table public.listados
  add column archivado_en timestamptz,
  add column archivado_por uuid,
  add foreign key (espacio_id, archivado_por) references public.responsables (espacio_id, id),
  add constraint archivo_completo check (num_nonnulls(archivado_en, archivado_por) in (0, 2));

-- Fecha acordada para devolver un préstamo. Opcional y distinta para cada persona.
alter table public.registros add column fecha_devolucion date;

-- Un listado archivado es de solo lectura para personas, productos y pagos.
-- Entregar, confirmar y corregir dinero ya cobrado sigue siendo posible.
create function privado.revisar_listado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fila jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_listado public.listados;
begin
  -- FOR SHARE: archivar espera a que terminen las operaciones en curso, y viceversa.
  select l.* into v_listado from public.listados l
  where l.id = coalesce(
    (v_fila ->> 'listado_id')::uuid,
    (select r.listado_id from public.registros r where r.id = (v_fila ->> 'registro_id')::uuid)
  )
  for share;
  if v_listado.archivado_en is not null then
    raise exception 'El listado está archivado. Restáuralo para hacer cambios.' using errcode = '23514';
  end if;
  if v_fila ->> 'fecha_devolucion' is not null and v_listado.clase <> 'prestamo' then
    raise exception 'Solo los préstamos tienen fecha de devolución.' using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger revisar_listado before insert or update of cliente_id, fecha_devolucion
  on public.registros for each row execute function privado.revisar_listado();
create trigger revisar_listado before insert or update or delete
  on public.productos for each row execute function privado.revisar_listado();
create trigger revisar_listado before insert
  on public.pagos for each row execute function privado.revisar_listado();

-- Ajustes compensatorios ------------------------------------------------------
-- Un pago confirmado no se toca: se corrige añadiendo una fila que suma o resta.
--   pago          el cliente pagó más o menos de lo anotado; cambia también lo confirmado
--   sin_entregar  parte del pago que el cobrador aún debía entregar nunca existió
--   recepcion     se confirmó dinero que no llegó; vuelve a quedar en manos del cobrador

create type public.tipo_ajuste as enum ('pago', 'sin_entregar', 'recepcion');

create table public.ajustes (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null,
  pago_id uuid not null,
  tipo public.tipo_ajuste not null,
  monto bigint not null check (monto <> 0 and abs(monto) <= 99999999999),
  efecto_pagado bigint not null
    generated always as (case when tipo = 'recepcion' then 0 else monto end) stored,
  efecto_confirmado bigint not null
    generated always as (case when tipo = 'sin_entregar' then 0 else monto end) stored,
  motivo text not null check (btrim(motivo) <> '' and char_length(motivo) <= 300),
  fecha timestamptz not null default now(),
  registrado_por uuid not null,
  foreign key (espacio_id, pago_id) references public.pagos (espacio_id, id),
  foreign key (espacio_id, registrado_por) references public.responsables (espacio_id, id),
  constraint ajuste_solo_resta check (tipo = 'pago' or monto < 0)
);
create index ajustes_pago_idx on public.ajustes (pago_id);
create index ajustes_espacio_fecha_idx on public.ajustes (espacio_id, fecha desc);

-- Vistas --------------------------------------------------------------------
-- Las columnas nuevas van al final para no cambiar las existentes.

create or replace view public.saldos_registros with (security_invoker = true) as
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
  end as estado_pago,
  c.nombre as cliente,
  l.nombre as listado,
  l.archivado_en,
  r.fecha_devolucion,
  coalesce(r.fecha_devolucion < (now() at time zone 'America/Bogota')::date, false)
    and t.total > p.pagado as vencido,
  r.creado_en
from public.registros r
join public.listados l on l.id = r.listado_id
join public.clientes c on c.id = r.cliente_id
cross join lateral (
  select coalesce(sum(monto), 0)::bigint as total
  from public.productos where registro_id = r.id
) t
cross join lateral (
  select coalesce(sum(pg.monto + a.pagado), 0)::bigint as pagado
  from public.pagos pg
  cross join lateral (
    select coalesce(sum(efecto_pagado), 0) as pagado
    from public.ajustes where pago_id = pg.id
  ) a
  where pg.registro_id = r.id and pg.anulado_en is null
) p;

-- Los ajustes se suman a cada parte: confirmado + por_confirmar + sin_entregar = monto.
create or replace view public.dinero_pagos with (security_invoker = true) as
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
    p.monto + a.pagado as monto,
    a.confirmado
      + case when p.rol_receptor = 'Administrador' then p.monto else c.total end as confirmado,
    a.pagado - a.confirmado + case
      when p.rol_receptor = 'Administrador' then 0
      else p.monto - e.total - c.directo
    end as sin_entregar
  from public.pagos p
  cross join lateral (
    select
      coalesce(sum(efecto_pagado), 0)::bigint as pagado,
      coalesce(sum(efecto_confirmado), 0)::bigint as confirmado
    from public.ajustes where pago_id = p.id
  ) a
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

create or replace view public.estado_entregas with (security_invoker = true) as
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
  end as estado,
  r.nombre as registrador,
  t.pagos,
  e.motivo_anulacion
from public.entregas e
join public.responsables r on r.id = e.registrado_por
cross join lateral (
  select coalesce(sum(monto), 0)::bigint as total, count(*)::integer as pagos
  from public.entrega_partidas where entrega_id = e.id
) t
cross join lateral (
  select coalesce(sum(monto), 0)::bigint as confirmado
  from public.confirmacion_partidas where entrega_id = e.id
) c;

-- El ajuste entra en la caja el día en que se hace, así que no altera cierres anteriores.
create or replace view public.flujo_caja with (security_invoker = true) as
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
select a.id, a.espacio_id, 'ajuste', c.nombre, a.efecto_pagado, a.fecha, r.listado_id, p.registro_id
from public.ajustes a
join public.pagos p on p.id = a.pago_id
join public.registros r on r.id = p.registro_id
join public.listados l on l.id = r.listado_id
join public.clientes c on c.id = r.cliente_id
where l.clase = 'venta' and p.anulado_en is null and a.efecto_pagado <> 0
union all
select m.id, m.espacio_id, m.tipo::text, m.titulo, m.monto, m.fecha, null, null
from public.movimientos m
where m.anulado_en is null;

create view public.historial_pagos with (security_invoker = true) as
select
  p.id as pago_id,
  p.espacio_id,
  p.registro_id,
  r.listado_id,
  l.nombre as listado,
  l.clase,
  r.cliente_id,
  c.nombre as cliente,
  p.tipo,
  p.monto,
  -- Con los ajustes aplicados. Cero si se anuló.
  coalesce(d.monto, 0) as monto_neto,
  m.nombre as metodo,
  p.fecha,
  p.registrado_en,
  p.registrado_por,
  quien.nombre as registrador,
  p.receptor_id,
  receptor.nombre as receptor,
  p.rol_receptor,
  case when p.anulado_en is null then d.estado_entrega else 'anulado' end as estado_entrega,
  coalesce(d.confirmado, 0) as confirmado,
  coalesce(d.por_confirmar, 0) as por_confirmar,
  coalesce(d.sin_entregar, 0) as sin_entregar,
  p.anulado_en,
  p.anulado_por,
  p.motivo_anulacion
from public.pagos p
join public.registros r on r.id = p.registro_id
join public.listados l on l.id = r.listado_id
join public.clientes c on c.id = r.cliente_id
join public.metodos_pago m on m.id = p.metodo_pago_id
join public.responsables quien on quien.id = p.registrado_por
join public.responsables receptor on receptor.id = p.receptor_id
left join public.dinero_pagos d on d.pago_id = p.id;

create view public.resumen_clientes with (security_invoker = true) as
select
  c.id as cliente_id,
  c.espacio_id,
  c.nombre,
  c.nombre_normalizado,
  s.registros,
  s.total,
  s.pagado,
  s.total - s.pagado as debe,
  s.debe_ventas,
  s.total - s.pagado - s.debe_ventas as debe_prestamos
from public.clientes c
cross join lateral (
  select
    count(*)::integer as registros,
    coalesce(sum(total), 0)::bigint as total,
    coalesce(sum(pagado), 0)::bigint as pagado,
    coalesce(sum(debe) filter (where clase = 'venta'), 0)::bigint as debe_ventas
  from public.saldos_registros where cliente_id = c.id
) s;

create view public.resumen_espacios with (security_invoker = true) as
select
  espacio_id,
  clase,
  count(*)::integer as listados,
  sum(personas)::integer as personas,
  sum(total)::bigint as total,
  sum(pagado)::bigint as pagado,
  sum(debe)::bigint as debe,
  sum(confirmado)::bigint as confirmado,
  sum(por_confirmar)::bigint as por_confirmar,
  sum(sin_entregar)::bigint as sin_entregar
from public.resumen_listados
group by espacio_id, clase;

-- Reglas de los ajustes --------------------------------------------------------

create function privado.revisar_ajuste()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pago public.pagos;
begin
  select * into strict v_pago from public.pagos where id = new.pago_id;
  -- Bloquea el registro y comprueba que el cliente no quede pagando de más.
  perform privado.verificar_saldo(v_pago.registro_id);
  select * into strict v_pago from public.pagos where id = new.pago_id;

  if v_pago.anulado_en is not null then
    raise exception 'El pago está anulado.' using errcode = '23514';
  end if;
  if v_pago.rol_receptor = 'Administrador' then
    if new.tipo <> 'pago' then
      raise exception 'Este pago lo recibió un administrador: solo se ajusta su monto.'
        using errcode = '23514';
    end if;
  elsif not exists (select from public.confirmacion_partidas where pago_id = v_pago.id) then
    raise exception 'Este pago aún no se ha confirmado: anúlalo y regístralo de nuevo.'
      using errcode = '23514';
  end if;
  if exists (
    select from public.dinero_pagos
    where pago_id = v_pago.id and least(confirmado, sin_entregar, por_confirmar) < 0
  ) then
    raise exception 'El ajuste supera el dinero disponible en ese estado.' using errcode = '23514';
  end if;
  return null;
end;
$$;

create trigger revisar_ajuste after insert on public.ajustes
  for each row execute function privado.revisar_ajuste();
create trigger impedir_cambios before update or delete on public.ajustes
  for each row execute function privado.impedir_cambios();
create trigger impedir_vaciado before truncate on public.ajustes
  for each statement execute function privado.impedir_cambios();
create trigger auditar after insert or update or delete on public.ajustes
  for each row execute function privado.auditar();

-- Lo que recibió un administrador ya está confirmado: se ajusta, no se anula.
create function privado.impedir_anular_confirmado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.anulado_en is null and new.anulado_en is not null and old.rol_receptor = 'Administrador' then
    raise exception 'Este pago ya está confirmado: corrígelo con un ajuste.' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger impedir_anular_confirmado before update on public.pagos
  for each row execute function privado.impedir_anular_confirmado();

alter table public.ajustes enable row level security;
create policy "Leer lo de mi espacio" on public.ajustes for select to authenticated
  using (espacio_id in (select privado.mis_espacios()));
grant select on public.ajustes, public.historial_pagos, public.resumen_clientes,
  public.resumen_espacios to authenticated;
