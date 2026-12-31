-- Lecturas por partes: ninguna pantalla descarga el negocio completo.
-- Todas son SECURITY INVOKER: aplican las políticas RLS de quien consulta.

drop function public.datos_espacio(uuid);

-- Índices ---------------------------------------------------------------------------

alter table public.listados
  add column nombre_normalizado text not null
    generated always as (privado.normalizar(nombre)) stored;

-- Repetido: unique (espacio_id, id) ya cubre las búsquedas por espacio.
drop index public.registros_espacio_idx;
-- Historial de un cobrador, y pagos por método, del más reciente al más antiguo.
drop index public.pagos_receptor_idx;
create index pagos_receptor_fecha_idx on public.pagos (receptor_id, fecha desc);
create index pagos_metodo_fecha_idx on public.pagos (metodo_pago_id, fecha desc);
-- Suma de productos por registro sin leer la tabla.
drop index public.productos_espacio_idx;
create index productos_espacio_registro_idx on public.productos (espacio_id, registro_id) include (monto);

-- Una persona copiada a un listado nuevo todavía no compra nada: no está pendiente ni pagada.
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
    when t.total = 0 then 'sin_compras'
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

-- Personas de un listado ----------------------------------------------------------------
-- LEFT JOIN: PostgreSQL omite las partes que una consulta no usa, como el conteo.

create view public.filas_registros with (security_invoker = true) as
select
  s.registro_id,
  s.espacio_id,
  s.listado_id,
  s.cliente_id,
  s.cliente,
  c.nombre_normalizado,
  s.total,
  s.pagado,
  s.debe,
  s.estado_pago,
  s.fecha_devolucion,
  s.vencido,
  p.productos,
  p.peso_oz,
  p.conceptos,
  d.confirmado,
  d.por_confirmar,
  d.sin_entregar,
  d.metodos,
  d.metodo_ids,
  d.receptor_ids
from public.saldos_registros s
join public.clientes c on c.id = s.cliente_id
left join lateral (
  select
    count(*)::integer as productos,
    coalesce(sum(peso_oz), 0)::double precision as peso_oz,
    coalesce(string_agg(concepto, ', ' order by posicion, id), '') as conceptos
  from public.productos where registro_id = s.registro_id
) p on true
left join lateral (
  select
    coalesce(sum(dp.confirmado), 0)::bigint as confirmado,
    coalesce(sum(dp.por_confirmar), 0)::bigint as por_confirmar,
    coalesce(sum(dp.sin_entregar), 0)::bigint as sin_entregar,
    coalesce(array_agg(distinct m.nombre), '{}') as metodos,
    coalesce(array_agg(distinct m.id), '{}') as metodo_ids,
    coalesce(array_agg(distinct dp.receptor_id), '{}') as receptor_ids
  from public.dinero_pagos dp
  join public.pagos pg on pg.id = dp.pago_id
  join public.metodos_pago m on m.id = pg.metodo_pago_id
  -- Un pago corregido hasta cero deja de contar, como uno anulado.
  where dp.registro_id = s.registro_id and dp.monto <> 0
) d on true;

-- Lo que ha pasado por las manos de cada responsable.
create view public.resumen_cobradores with (security_invoker = true) as
select
  espacio_id,
  receptor_id as responsable_id,
  sum(monto)::bigint as recibido,
  sum(sin_entregar)::bigint as sin_entregar,
  sum(por_confirmar)::bigint as por_confirmar
from public.dinero_pagos
group by espacio_id, receptor_id;

grant select on public.filas_registros, public.resumen_cobradores to authenticated, service_role;

-- Al abrir la aplicación -------------------------------------------------------------------

create function public.datos_negocio(p_espacio_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'espacio', to_jsonb(e),
    'responsables', (select coalesce(jsonb_agg(to_jsonb(r) order by r.creado_en, r.nombre), '[]')
      from public.responsables r where r.espacio_id = e.id),
    'categorias', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre)
        order by c.nombre_normalizado), '[]')
      from public.categorias c where c.espacio_id = e.id),
    'metodos', (select jsonb_agg(jsonb_build_object(
        'id', m.id, 'nombre', m.nombre, 'propio', m.propio, 'activo', m.activo
      ) order by m.posicion, m.nombre)
      from privado.metodos_de(e.id) m)
  )
  from public.espacios e where e.id = p_espacio_id;
$$;

create function public.resumen_negocio(p_espacio_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with compras as (
    select registro_id, sum(monto)::bigint as total
    from public.productos where espacio_id = p_espacio_id group by registro_id
  ), dinero as (
    select registro_id, sum(monto)::bigint as pagado, sum(confirmado)::bigint as confirmado,
      sum(por_confirmar)::bigint as por_confirmar, sum(sin_entregar)::bigint as sin_entregar,
      count(*) filter (where monto <> 0) as pagos
    from public.dinero_pagos where espacio_id = p_espacio_id group by registro_id
  ), filas as materialized (
    select l.clase, r.cliente_id,
      coalesce(c.total, 0) as total, coalesce(d.pagado, 0) as pagado,
      coalesce(d.confirmado, 0) as confirmado, coalesce(d.por_confirmar, 0) as por_confirmar,
      coalesce(d.sin_entregar, 0) as sin_entregar, coalesce(d.pagos, 0) as pagos
    from public.registros r
    join public.listados l on l.id = r.listado_id
    left join compras c on c.registro_id = r.id
    left join dinero d on d.registro_id = r.id
    where r.espacio_id = p_espacio_id
  ), por_clase as (
    select k.clase, jsonb_build_object(
      'listados', (select count(*) from public.listados
        where espacio_id = p_espacio_id and clase = k.clase and archivado_en is null),
      'archivados', (select count(*) from public.listados
        where espacio_id = p_espacio_id and clase = k.clase and archivado_en is not null),
      'personas', count(f.cliente_id),
      'total', coalesce(sum(f.total), 0),
      'pagado', coalesce(sum(f.pagado), 0),
      'debe', coalesce(sum(f.total - f.pagado), 0),
      'confirmado', coalesce(sum(f.confirmado), 0),
      'porConfirmar', coalesce(sum(f.por_confirmar), 0),
      'sinEntregar', coalesce(sum(f.sin_entregar), 0)
    ) as datos
    from unnest(enum_range(null::public.clase_listado)) as k (clase)
    left join filas f on f.clase = k.clase
    group by k.clase
  )
  select jsonb_object_agg(clase, datos) || jsonb_build_object(
    'deudores', (select count(distinct cliente_id) from filas where total > pagado),
    'pagos', (select coalesce(sum(pagos), 0) from filas)
  )
  from por_clase;
$$;

-- Historial de pagos ---------------------------------------------------------------------------
-- Primero elige y cuenta con lo mínimo; el detalle se calcula solo para la página pedida.

create function public.buscar_pagos(
  p_espacio_id uuid,
  p_desde integer default 0,
  p_limite integer default 50,
  p_texto text default '',
  p_tipo public.tipo_pago default null,
  p_metodo_id uuid default null,
  p_receptor_id uuid default null,
  p_registro_id uuid default null,
  p_listado_id uuid default null,
  p_cliente_id uuid default null
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with corregidos as (
    select pago_id, sum(efecto_pagado) as efecto
    from public.ajustes where espacio_id = p_espacio_id group by pago_id
  ), elegidos as materialized (
    select p.id, p.fecha, p.monto + coalesce(a.efecto, 0) as neto
    from public.pagos p
    join public.registros r on r.id = p.registro_id
    join public.listados l on l.id = r.listado_id
    join public.clientes c on c.id = r.cliente_id
    left join corregidos a on a.pago_id = p.id
    where p.espacio_id = p_espacio_id and p.anulado_en is null
      and p.monto + coalesce(a.efecto, 0) <> 0
      and (p_tipo is null or p.tipo = p_tipo)
      and (p_metodo_id is null or p.metodo_pago_id = p_metodo_id)
      and (p_receptor_id is null or p.receptor_id = p_receptor_id)
      and (p_registro_id is null or p.registro_id = p_registro_id)
      and (p_listado_id is null or r.listado_id = p_listado_id)
      and (p_cliente_id is null or r.cliente_id = p_cliente_id)
      and (p_texto = '' or strpos(
        c.nombre_normalizado || ' ' || l.nombre_normalizado, privado.normalizar(p_texto)) > 0)
  ), pagina as (
    select id, fecha from elegidos order by fecha desc, id offset p_desde limit p_limite
  )
  select jsonb_build_object(
    'total', (select count(*) from elegidos),
    'monto', (select coalesce(sum(neto), 0) from elegidos),
    -- Una subconsulta por fila: con un IN, PostgreSQL puede calcular el historial completo.
    'filas', (select coalesce(jsonb_agg(
        (select to_jsonb(h) from public.historial_pagos h where h.pago_id = g.id)
        order by g.fecha desc, g.id
      ), '[]') from pagina g)
  );
$$;

-- Personas del negocio ------------------------------------------------------------------------

create function public.buscar_clientes(
  p_espacio_id uuid,
  p_desde integer default 0,
  p_limite integer default 50,
  p_texto text default '',
  p_con_deuda boolean default null,
  p_por_deuda boolean default false
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with hallados as materialized (
    select id, nombre, nombre_normalizado from public.clientes
    where espacio_id = p_espacio_id
      and (p_texto = '' or strpos(nombre_normalizado, privado.normalizar(p_texto)) > 0)
  ), compras as (
    select registro_id, sum(monto) as total
    from public.productos where espacio_id = p_espacio_id group by registro_id
  ), corregidos as (
    select pago_id, sum(efecto_pagado) as efecto
    from public.ajustes where espacio_id = p_espacio_id group by pago_id
  ), pagos as (
    select p.registro_id, sum(p.monto + coalesce(a.efecto, 0)) as pagado
    from public.pagos p left join corregidos a on a.pago_id = p.id
    where p.espacio_id = p_espacio_id and p.anulado_en is null group by p.registro_id
  ), saldos as materialized (
    select h.id as "clienteId", h.nombre, h.nombre_normalizado as orden,
      count(*) as registros,
      coalesce(sum(c.total), 0) as total,
      coalesce(sum(p.pagado), 0) as pagado,
      coalesce(sum(c.total), 0) - coalesce(sum(p.pagado), 0) as debe
    from hallados h
    join public.registros r on r.cliente_id = h.id
    left join compras c on c.registro_id = r.id
    left join pagos p on p.registro_id = r.id
    group by h.id, h.nombre, h.nombre_normalizado
  ), elegidos as (
    select * from saldos where p_con_deuda is null or p_con_deuda = (debe > 0)
  ), pagina as (
    select *, row_number() over (
      order by case when p_por_deuda then debe end desc nulls last, orden
    ) as fila
    from elegidos
    order by fila offset p_desde limit p_limite
  )
  select jsonb_build_object(
    'total', (select count(*) from elegidos),
    'debe', (select coalesce(sum(debe), 0) from elegidos),
    'filas', (select coalesce(jsonb_agg(to_jsonb(g) - 'orden' - 'fila' order by fila), '[]')
      from pagina g)
  );
$$;

-- Movimientos y caja -----------------------------------------------------------------------------
-- El importe de un cobro incluye sus correcciones, como en el historial de pagos.

create function privado.movimientos_netos(p_espacio_id uuid)
returns table (
  id uuid, tipo text, titulo text, monto bigint, fecha timestamptz,
  listado_id uuid, registro_id uuid, texto text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id, case p.tipo when 'completo' then 'venta' else 'abono' end, c.nombre,
    p.monto + coalesce(a.efecto, 0)::bigint, p.fecha, r.listado_id, r.id,
    c.nombre_normalizado || ' ' || l.nombre_normalizado
      || case p.tipo when 'completo' then ' cobro venta' else ' abono' end
  from public.pagos p
  join public.registros r on r.id = p.registro_id
  join public.listados l on l.id = r.listado_id
  join public.clientes c on c.id = r.cliente_id
  left join (
    select pago_id, sum(efecto_pagado) as efecto
    from public.ajustes where espacio_id = p_espacio_id group by pago_id
  ) a on a.pago_id = p.id
  where p.espacio_id = p_espacio_id and p.anulado_en is null and l.clase = 'venta'
    and p.monto + coalesce(a.efecto, 0) <> 0
  union all
  select m.id, case m.tipo when 'ingreso' then 'abono' else 'gasto' end, m.titulo, m.monto, m.fecha,
    null, null, privado.normalizar(m.titulo) || case m.tipo when 'ingreso' then ' abono' else ' gasto' end
  from public.movimientos m
  where m.espacio_id = p_espacio_id and m.anulado_en is null;
$$;
grant execute on function privado.movimientos_netos(uuid) to authenticated;

create function public.buscar_movimientos(
  p_espacio_id uuid,
  p_desde integer default 0,
  p_limite integer default 50,
  p_texto text default '',
  p_monto bigint default null,
  p_tipo text default null,
  p_por_monto boolean default false,
  p_dia_desde date default null,
  p_dia_hasta date default null
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with elegidos as materialized (
    select * from privado.movimientos_netos(p_espacio_id)
    where (p_tipo is null or tipo = p_tipo)
      and (p_texto = '' or monto = p_monto or strpos(texto, privado.normalizar(p_texto)) > 0)
      and (p_dia_desde is null or (fecha at time zone 'America/Bogota')::date >= p_dia_desde)
      and (p_dia_hasta is null or (fecha at time zone 'America/Bogota')::date <= p_dia_hasta)
  ), pagina as (
    select *, row_number() over (
      order by case when p_por_monto then monto end desc nulls last, fecha desc, id
    ) as fila
    from elegidos order by fila offset p_desde limit p_limite
  )
  select jsonb_build_object(
    'total', (select count(*) from elegidos),
    'filas', (select coalesce(jsonb_agg(to_jsonb(g) - 'fila' - 'texto' order by fila), '[]')
      from pagina g)
  );
$$;

-- Saldo histórico y totales por día, en hora de Colombia.
create function public.resumen_caja(p_espacio_id uuid, p_dia_desde date)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with dias as materialized (
    select (fecha at time zone 'America/Bogota')::date as dia,
      coalesce(sum(monto) filter (where tipo = 'venta'), 0) as venta,
      coalesce(sum(monto) filter (where tipo = 'abono'), 0) as abono,
      coalesce(sum(monto) filter (where tipo = 'gasto'), 0) as gasto,
      count(*) as operaciones
    from privado.movimientos_netos(p_espacio_id)
    group by 1
  )
  select jsonb_build_object(
    'ingresos', coalesce(sum(venta + abono), 0),
    'gastos', coalesce(sum(gasto), 0),
    'dias', coalesce(jsonb_agg(to_jsonb(d) order by dia) filter (where dia >= p_dia_desde), '[]')
  )
  from dias d;
$$;

-- Entregas ------------------------------------------------------------------------------------------

create function public.historial_traslados(
  p_espacio_id uuid,
  p_desde integer default 0,
  p_limite integer default 30
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with todos as materialized (
    select e.id::text as id, false as confirmada, e.fecha, e.registrado_por, e.id as entrega_id,
      null::uuid as confirmacion_id, null::bigint as monto
    from public.entregas e where e.espacio_id = p_espacio_id and e.anulado_en is null
    union all
    -- Una confirmación que cubre varias entregas se muestra separada por entrega.
    select c.id || coalesce(':' || p.entrega_id, ''), true, c.fecha, c.registrado_por, p.entrega_id,
      c.id, null
    from public.confirmaciones c
    join (
      select distinct confirmacion_id, entrega_id from public.confirmacion_partidas
      where espacio_id = p_espacio_id
    ) p on p.confirmacion_id = c.id
    where c.espacio_id = p_espacio_id
    union all
    select a.id::text, true, a.fecha, a.registrado_por, null, null, a.efecto_confirmado
    from public.ajustes a join public.pagos p on p.id = a.pago_id
    where a.espacio_id = p_espacio_id and a.efecto_confirmado <> 0 and p.rol_receptor = 'Cobrador'
  ), pagina as (
    select * from todos order by fecha desc, id offset p_desde limit p_limite
  ), filas as (
    select g.id, g.confirmada, g.fecha, g.registrado_por as "autorId",
      coalesce(g.monto, d.monto, 0) as monto,
      case when g.monto is null then d.pagos else 1 end as pagos,
      not g.confirmada and not exists (
        select from public.confirmacion_partidas where entrega_id = g.entrega_id
      ) as anulable
    from pagina g
    cross join lateral (
      select sum(x.monto)::bigint as monto, count(*) as pagos from (
        select monto from public.entrega_partidas
        where not g.confirmada and entrega_id = g.entrega_id
        union all
        select monto from public.confirmacion_partidas
        where confirmacion_id = g.confirmacion_id and entrega_id is not distinct from g.entrega_id
      ) x
    ) d
  )
  select jsonb_build_object(
    'total', (select count(*) from todos),
    'filas', (select coalesce(jsonb_agg(to_jsonb(f) order by f.fecha desc, f.id), '[]') from filas f)
  );
$$;

-- Lo que quien consulta puede entregar o confirmar, por cobrador.
create function public.dinero_disponible(
  p_espacio_id uuid,
  p_registro_ids uuid[] default null,
  p_cobrador_id uuid default null
)
returns table (
  cobrador_id uuid, sin_entregar bigint, por_confirmar bigint,
  personas_sin_entregar integer, personas integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select dp.receptor_id, sum(dp.sin_entregar)::bigint, sum(dp.por_confirmar)::bigint,
    (count(distinct dp.registro_id) filter (where dp.sin_entregar > 0))::integer,
    count(distinct dp.registro_id)::integer
  from public.dinero_pagos dp
  join public.pagos p on p.id = dp.pago_id
  where dp.espacio_id = p_espacio_id and p.rol_receptor = 'Cobrador'
    and dp.sin_entregar + dp.por_confirmar > 0
    and (p_registro_ids is null or dp.registro_id = any (p_registro_ids))
    and (p_cobrador_id is null or dp.receptor_id = p_cobrador_id)
    and (
      p_espacio_id in (select privado.espacios_que_administro())
      or dp.receptor_id = privado.mi_responsable(p_espacio_id)
    )
  group by dp.receptor_id;
$$;

-- Detalle ----------------------------------------------------------------------------------------------
-- Todo sobre uno o varios registros, en una sola consulta: los datos son del mismo instante.

create function public.datos_registros(
  p_espacio_id uuid,
  p_registro_id uuid default null,
  p_cliente_id uuid default null,
  p_desde integer default 0,
  p_limite integer default 20
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with elegidos as materialized (
    select r.* from public.registros r
    where r.espacio_id = p_espacio_id and (r.id = p_registro_id or r.cliente_id = p_cliente_id)
    order by r.creado_en desc, r.id offset p_desde limit p_limite
  ), pagos as materialized (
    select h.* from public.historial_pagos h
    where h.registro_id = any (array(select id from elegidos)) and h.anulado_en is null
  ), entregado as materialized (
    select ep.* from public.entrega_partidas ep
    join public.entregas e on e.id = ep.entrega_id and e.anulado_en is null
    where ep.pago_id in (select pago_id from pagos)
  ), confirmado as materialized (
    select * from public.confirmacion_partidas where pago_id in (select pago_id from pagos)
  )
  select jsonb_build_object(
    'total', (select count(*) from public.registros
      where espacio_id = p_espacio_id and (id = p_registro_id or cliente_id = p_cliente_id)),
    'cliente', (select to_jsonb(c) from public.resumen_clientes c
      where c.cliente_id = p_cliente_id and c.espacio_id = p_espacio_id),
    'registros', (select coalesce(jsonb_agg(to_jsonb(r) order by r.creado_en desc, r.id), '[]')
      from elegidos r),
    'listados', (select coalesce(jsonb_agg(to_jsonb(l)), '[]')
      from public.listados l where l.id in (select listado_id from elegidos)),
    'clientes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre)), '[]')
      from public.clientes c where c.id in (select cliente_id from elegidos)),
    'productos', (select coalesce(jsonb_agg(to_jsonb(p) order by p.posicion, p.id), '[]')
      from public.productos p where p.registro_id in (select id from elegidos)),
    'pagos', (select coalesce(jsonb_agg(to_jsonb(p) order by p.fecha, p.pago_id), '[]') from pagos p),
    'cambios', (select coalesce(jsonb_agg(to_jsonb(c) order by c.creado_en, c.id), '[]')
      from public.registro_cambios c where c.registro_id in (select id from elegidos)),
    'entregas', (select coalesce(jsonb_agg(to_jsonb(e) order by e.fecha, e.id), '[]')
      from public.entregas e where e.id in (select entrega_id from entregado)),
    'entrega_partidas', (select coalesce(jsonb_agg(to_jsonb(e)), '[]') from entregado e),
    'confirmaciones', (select coalesce(jsonb_agg(to_jsonb(c) order by c.fecha, c.id), '[]')
      from public.confirmaciones c where c.id in (select confirmacion_id from confirmado)),
    'confirmacion_partidas', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from confirmado c),
    'ajustes', (select coalesce(jsonb_agg(to_jsonb(a) order by a.fecha, a.id), '[]')
      from public.ajustes a where a.pago_id in (select pago_id from pagos))
  );
$$;

grant execute on function
  public.datos_negocio(uuid),
  public.resumen_negocio(uuid),
  public.buscar_pagos(uuid, integer, integer, text, public.tipo_pago, uuid, uuid, uuid, uuid, uuid),
  public.buscar_clientes(uuid, integer, integer, text, boolean, boolean),
  public.buscar_movimientos(uuid, integer, integer, text, bigint, text, boolean, date, date),
  public.resumen_caja(uuid, date),
  public.historial_traslados(uuid, integer, integer),
  public.dinero_disponible(uuid, uuid[], uuid),
  public.datos_registros(uuid, uuid, uuid, integer, integer)
to authenticated;
