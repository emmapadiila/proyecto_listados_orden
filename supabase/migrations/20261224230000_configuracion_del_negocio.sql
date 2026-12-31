-- Preferencias del negocio, métodos de pago propios y duplicado de listados.

-- Preferencias ----------------------------------------------------------------

alter table public.espacios
  -- Solo monedas que se escriben con «$». Los importes son enteros en todas: cambiarla no convierte nada.
  add column moneda text not null default 'COP'
    check (moneda in ('COP', 'ARS', 'CLP', 'DOP', 'MXN', 'USD')),
  -- Se propone al crear un listado. Cada listado guarda después su propio precio.
  add column precio_libra bigint check (precio_libra between 1 and 99999999999),
  -- Se añade al final de los mensajes de cobro. Por ejemplo, a qué número consignar.
  add column nota_cobro text check (btrim(nota_cobro) <> '' and char_length(nota_cobro) <= 300),
  add column metodo_predeterminado_id uuid references public.metodos_pago (id),
  add column metodos_ocultos uuid[] not null default '{}';

-- Métodos de pago ---------------------------------------------------------------
-- Los cinco iniciales son comunes a todos los negocios: cada uno puede ocultarlos o añadir otros.

alter table public.metodos_pago
  add column espacio_id uuid references public.espacios (id) on delete restrict,
  add column nombre_normalizado text not null
    generated always as (privado.normalizar(nombre)) stored,
  add check (char_length(nombre) <= 40),
  drop constraint metodos_pago_nombre_key,
  add constraint metodos_pago_nombre_unico unique nulls not distinct (espacio_id, nombre_normalizado);

drop policy "Leer los métodos de pago" on public.metodos_pago;
create policy "Leer los métodos comunes y los propios" on public.metodos_pago
  for select to authenticated
  using (espacio_id is null or espacio_id in (select privado.mis_espacios()));

create trigger auditar after insert or update or delete on public.metodos_pago
  for each row execute function privado.auditar();

create function privado.metodos_de(p_espacio_id uuid)
returns table (id uuid, nombre text, propio boolean, activo boolean, posicion smallint)
language sql
stable
security invoker
set search_path = ''
as $$
  select m.id, m.nombre, m.espacio_id is not null, m.activo and m.id <> all (e.metodos_ocultos), m.posicion
  from public.espacios e
  join public.metodos_pago m on m.espacio_id is null or m.espacio_id = e.id
  where e.id = p_espacio_id;
$$;
grant execute on function privado.metodos_de(uuid) to authenticated;

create function public.guardar_metodo(
  p_espacio_id uuid,
  p_nombre text,
  p_activo boolean default true,
  p_metodo_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_metodo public.metodos_pago;
  v_nombre text := btrim(regexp_replace(p_nombre, '\s+', ' ', 'g'));
  v_id uuid := p_metodo_id;
begin
  perform privado.exigir_admin(p_espacio_id);
  -- Un cambio a la vez: dos simultáneos podrían dejar el negocio sin métodos.
  perform from public.espacios where id = p_espacio_id for update;

  if v_id is not null then
    select * into v_metodo from public.metodos_pago
    where id = v_id and (espacio_id is null or espacio_id = p_espacio_id);
    if not found then
      raise exception 'Este método de pago ya no está disponible.' using errcode = 'P0002';
    end if;
  end if;

  if v_id is not null and v_metodo.espacio_id is null then
    -- Los métodos comunes no se renombran: solo se muestran u ocultan en este negocio.
    update public.espacios
    set metodos_ocultos = array_remove(metodos_ocultos, v_id)
      || case when p_activo then '{}'::uuid[] else array[v_id] end
    where id = p_espacio_id;
  else
    if coalesce(v_nombre, '') = '' then
      raise exception 'Escribe el nombre del método de pago.' using errcode = '22023';
    end if;
    if exists (
      select from public.metodos_pago
      where (espacio_id is null or espacio_id = p_espacio_id)
        and nombre_normalizado = privado.normalizar(v_nombre) and id is distinct from v_id
    ) then
      raise exception 'Ya existe un método de pago con ese nombre.' using errcode = '23505';
    end if;
    if v_id is null then
      insert into public.metodos_pago (espacio_id, nombre, posicion, activo)
      values (p_espacio_id, v_nombre, 100, p_activo) returning id into v_id;
    else
      update public.metodos_pago set nombre = v_nombre, activo = p_activo where id = v_id;
    end if;
  end if;

  if not exists (select from privado.metodos_de(p_espacio_id) where activo) then
    raise exception 'Deja al menos un método de pago activo.' using errcode = '23514';
  end if;
  update public.espacios set metodo_predeterminado_id = null
  where id = p_espacio_id and metodo_predeterminado_id = v_id and not p_activo;
  return v_id;
end;
$$;
comment on function public.guardar_metodo is
  'Crea, renombra, oculta o muestra un método de pago del negocio. No se eliminan: los pagos los citan.';

create function public.configurar_espacio(p_espacio_id uuid, p_cambios jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_metodo_id uuid := (p_cambios ->> 'metodo_predeterminado_id')::uuid;
begin
  perform privado.exigir_admin(p_espacio_id);
  if v_metodo_id is not null and not exists (
    select from privado.metodos_de(p_espacio_id) where id = v_metodo_id and activo
  ) then
    raise exception 'Selecciona un método de pago válido.' using errcode = '22023';
  end if;
  -- Solo cambia lo que viene en p_cambios. Un null explícito borra el valor.
  update public.espacios set
    nombre = case when p_cambios ? 'nombre' then btrim(p_cambios ->> 'nombre') else nombre end,
    moneda = case when p_cambios ? 'moneda' then p_cambios ->> 'moneda' else moneda end,
    precio_libra = case when p_cambios ? 'precio_libra'
      then (p_cambios ->> 'precio_libra')::bigint else precio_libra end,
    nota_cobro = case when p_cambios ? 'nota_cobro'
      then nullif(btrim(p_cambios ->> 'nota_cobro'), '') else nota_cobro end,
    metodo_predeterminado_id = case when p_cambios ? 'metodo_predeterminado_id'
      then v_metodo_id else metodo_predeterminado_id end
  where id = p_espacio_id;
end;
$$;

-- Igual que antes, salvo que el método debe estar disponible en este negocio.
create or replace function public.registrar_pago(
  p_registro_id uuid,
  p_monto bigint,
  p_metodo text,
  p_receptor_id uuid,
  p_clave uuid,
  p_fecha timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_espacio_id uuid;
  v_actor public.responsables;
  v_previo public.pagos;
  v_metodo_id uuid;
  v_debe bigint;
  v_monto bigint;
  v_pago_id uuid;
begin
  select espacio_id into v_espacio_id from public.registros where id = p_registro_id;
  v_actor := privado.exigir_responsable(v_espacio_id);
  if p_clave is null then
    raise exception 'Falta la clave que evita pagos duplicados.' using errcode = '22023';
  end if;

  -- Un segundo envío simultáneo espera aquí y luego encuentra el pago ya guardado.
  perform privado.bloquear_registro(p_registro_id);
  select * into v_previo from public.pagos
  where espacio_id = v_espacio_id and clave_idempotencia = p_clave;
  if found then
    if v_previo.registro_id <> p_registro_id
      or v_previo.monto <> coalesce(p_monto, v_previo.monto)
      or (v_previo.tipo = 'completo') <> (p_monto is null)
    then
      raise exception 'La clave ya se usó en otro pago.' using errcode = '23505';
    end if;
    return v_previo.id;
  end if;

  -- Un cobrador solo responde por lo que él recibe: no puede dar por recibido
  -- el dinero en nombre de un administrador ni cargárselo a otro cobrador.
  if v_actor.rol = 'Cobrador' and p_receptor_id is distinct from v_actor.id then
    raise exception 'Como cobrador, solo puedes registrar dinero que recibiste tú.'
      using errcode = '42501';
  end if;
  if not exists (
    select from public.responsables
    where id = p_receptor_id and espacio_id = v_espacio_id and activo
  ) then
    raise exception 'Revisa quién recibió el dinero.' using errcode = '22023';
  end if;
  select id into v_metodo_id from privado.metodos_de(v_espacio_id)
  where nombre = p_metodo and activo;
  if not found then
    raise exception 'Selecciona un método de pago válido.' using errcode = '22023';
  end if;
  if p_fecha > now() then
    raise exception 'La fecha del pago no puede estar en el futuro.' using errcode = '22023';
  end if;

  select debe into v_debe from public.saldos_registros where registro_id = p_registro_id;
  v_monto := coalesce(p_monto, v_debe);
  if v_monto <= 0 or v_monto > v_debe then
    raise exception 'El monto debe ser mayor a cero y no superar el saldo pendiente.'
      using errcode = '23514';
  end if;

  insert into public.pagos (
    espacio_id, registro_id, tipo, monto, metodo_pago_id, fecha,
    registrado_por, receptor_id, rol_receptor, clave_idempotencia
  ) values (
    v_espacio_id, p_registro_id,
    case when p_monto is null then 'completo' else 'abono' end::public.tipo_pago,
    v_monto, v_metodo_id, coalesce(p_fecha, now()),
    v_actor.id, p_receptor_id, 'Cobrador', p_clave -- el rol lo corrige preparar_pago
  ) returning id into v_pago_id;
  return v_pago_id;
end;
$$;

-- Duplicar un listado -------------------------------------------------------------

create function public.duplicar_listado(
  p_listado_id uuid,
  p_nombre text,
  p_con_personas boolean,
  p_clave uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_original public.listados;
  v_autor uuid;
  v_id uuid;
begin
  select * into v_original from public.listados where id = p_listado_id;
  v_autor := (privado.exigir_responsable(v_original.espacio_id)).id;
  v_id := privado.reservar_operacion(
    p_clave, 'duplicar_listado', jsonb_build_array(p_listado_id, p_nombre, p_con_personas)
  );
  if v_id is not null then
    return v_id;
  end if;
  insert into public.listados (espacio_id, nombre, clase, precio, unidad, categoria_id, creado_por)
  values (
    v_original.espacio_id, btrim(p_nombre), v_original.clase, v_original.precio,
    v_original.unidad, v_original.categoria_id, v_autor
  ) returning id into v_id;
  -- Sin productos no hay deuda: cada persona empieza en cero.
  if p_con_personas then
    insert into public.registros (espacio_id, listado_id, cliente_id, creado_por)
    select espacio_id, v_id, cliente_id, v_autor
    from public.registros where listado_id = p_listado_id;
  end if;
  return privado.terminar_operacion(p_clave, v_id);
end;
$$;
comment on function public.duplicar_listado is
  'Copia la configuración y, si se pide, las personas. Nunca productos, pagos ni fechas de devolución.';

-- Entregar todo lo de un cobrador sin enviar la lista de personas ----------------------

create function privado.registros_con_dinero(p_accion text, p_cobrador_id uuid, p_clave uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct registro_id), '{}') from (
    select registro_id from public.dinero_pagos
    where receptor_id = p_cobrador_id
      and (sin_entregar > 0 or (p_accion = 'confirmar' and por_confirmar > 0))
    union all
    -- Al repetir la solicitud ya no queda dinero: se vuelve a los registros de la primera vez.
    select p.registro_id from public.entregas e
    join public.entrega_partidas ep on ep.entrega_id = e.id
    join public.pagos p on p.id = ep.pago_id
    where e.clave_idempotencia = p_clave and p.receptor_id = p_cobrador_id
    union all
    select p.registro_id from public.confirmaciones c
    join public.confirmacion_partidas cp on cp.confirmacion_id = c.id
    join public.pagos p on p.id = cp.pago_id
    where c.clave_idempotencia = p_clave and p.receptor_id = p_cobrador_id
  ) r;
$$;

create or replace function public.registrar_entrega(
  p_registro_ids uuid[],
  p_clave uuid,
  p_monto bigint default null,
  p_cobrador_id uuid default null
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select privado.mover_dinero(
    'entregar',
    coalesce(p_registro_ids, privado.registros_con_dinero('entregar', p_cobrador_id, p_clave)),
    p_monto, p_cobrador_id, p_clave
  );
$$;
comment on function public.registrar_entrega is
  'Agrupa en una entrega el dinero que tienen los cobradores. Sin p_monto entrega todo; sin p_registro_ids, todo lo de p_cobrador_id. Un cobrador solo entrega lo suyo.';

create or replace function public.confirmar_recepcion(
  p_registro_ids uuid[],
  p_clave uuid,
  p_monto bigint default null,
  p_cobrador_id uuid default null
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select privado.mover_dinero(
    'confirmar',
    coalesce(p_registro_ids, privado.registros_con_dinero('confirmar', p_cobrador_id, p_clave)),
    p_monto, p_cobrador_id, p_clave
  );
$$;
comment on function public.confirmar_recepcion is
  'Un administrador confirma el dinero recibido, primero el de entregas ya reportadas. Sin p_monto confirma todo; sin p_registro_ids, todo lo de p_cobrador_id.';

-- Mantenimiento -------------------------------------------------------------------
-- Las claves contra duplicados solo sirven mientras alguien puede reintentar.

create index operaciones_fecha_idx on privado.operaciones (creado_en);
create function privado.limpiar_operaciones()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from privado.operaciones where creado_en < now() - interval '30 days';
$$;
comment on function privado.limpiar_operaciones is 'Para una tarea diaria de pg_cron. Ver docs/produccion.md.';

revoke execute on function
  privado.registros_con_dinero(text, uuid, uuid),
  privado.limpiar_operaciones()
from public;
grant execute on function
  public.guardar_metodo(uuid, text, boolean, uuid),
  public.configurar_espacio(uuid, jsonb),
  public.duplicar_listado(uuid, text, boolean, uuid)
to authenticated;
-- El nombre ya se cambia con configurar_espacio.
revoke update (nombre) on public.espacios from authenticated;
drop policy "Renombrar como administrador" on public.espacios;
