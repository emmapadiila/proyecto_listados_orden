-- Operaciones atómicas: cada función es una transacción. Todo se guarda o no se guarda nada.
-- Usan SECURITY DEFINER porque las tablas de dinero no aceptan escrituras directas,
-- y por eso cada una comprueba primero quién llama.

create function privado.exigir_responsable(p_espacio_id uuid)
returns public.responsables
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_responsable public.responsables;
begin
  select * into v_responsable from public.responsables
  where id = privado.mi_responsable(p_espacio_id);
  if not found then
    -- El mismo mensaje si no existe o si es de otro espacio, para no revelar datos.
    raise exception 'No existe o no tienes acceso.' using errcode = '42501';
  end if;
  return v_responsable;
end;
$$;

create function privado.exigir_admin(p_espacio_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_responsable public.responsables := privado.exigir_responsable(p_espacio_id);
begin
  if v_responsable.rol <> 'Administrador' then
    raise exception 'Solo un administrador puede hacer esto.' using errcode = '42501';
  end if;
  return v_responsable.id;
end;
$$;

-- Cuentas ---------------------------------------------------------------

create function public.crear_espacio(p_nombre text, p_nombre_responsable text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_espacio_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Inicia sesión para continuar.' using errcode = '42501';
  end if;
  insert into public.espacios (nombre) values (btrim(p_nombre)) returning id into v_espacio_id;
  insert into public.responsables (espacio_id, usuario_id, nombre, rol)
  values (v_espacio_id, (select auth.uid()), btrim(p_nombre_responsable), 'Administrador');
  return v_espacio_id;
end;
$$;
comment on function public.crear_espacio is
  'Crea un negocio y deja como administrador a quien lo crea.';

create function public.vincular_mi_cuenta()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := (select auth.uid());
  v_correo text;
  v_cantidad integer;
begin
  select lower(email) into v_correo from auth.users
  where id = v_usuario and email_confirmed_at is not null;
  if v_correo is null then
    raise exception 'Confirma tu correo para continuar.' using errcode = '42501';
  end if;
  update public.responsables r set usuario_id = v_usuario
  where r.correo = v_correo and r.usuario_id is null and r.activo
    and not exists (
      select from public.responsables otro
      where otro.espacio_id = r.espacio_id and otro.usuario_id = v_usuario
    );
  get diagnostics v_cantidad = row_count;
  return v_cantidad;
end;
$$;
comment on function public.vincular_mi_cuenta is
  'Une la cuenta con los responsables creados con su correo confirmado. Devuelve cuántos unió.';

-- Personas y productos --------------------------------------------------

create function privado.foto_registro(p_registro_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'cliente', c.nombre,
    'total', coalesce(sum(p.monto), 0),
    'productos', coalesce(jsonb_agg(jsonb_build_object(
      'concepto', p.concepto, 'monto', p.monto, 'peso_oz', p.peso_oz, 'cantidad', p.cantidad
    ) order by p.posicion, p.id) filter (where p.id is not null), '[]')
  )
  from public.registros r
  join public.clientes c on c.id = r.cliente_id
  left join public.productos p on p.registro_id = r.id
  where r.id = p_registro_id
  group by c.nombre;
$$;

create function public.guardar_persona(
  p_listado_id uuid,
  p_nombre text,
  p_productos jsonb,
  p_registro_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre text := btrim(regexp_replace(p_nombre, '\s+', ' ', 'g'));
  v_espacio_id uuid;
  v_autor uuid;
  v_registro public.registros;
  v_cliente_id uuid;
  v_antes jsonb;
  v_posicion integer := 0;
begin
  select espacio_id into v_espacio_id from public.listados where id = p_listado_id;
  v_autor := (privado.exigir_responsable(v_espacio_id)).id;

  if coalesce(v_nombre, '') = '' then
    raise exception 'Escribe el nombre de la persona.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_productos) is distinct from 'array'
    or jsonb_array_length(p_productos) not between 1 and 200
  then
    raise exception 'Incluye entre 1 y 200 productos.' using errcode = '22023';
  end if;

  select id into v_cliente_id from public.clientes
  where espacio_id = v_espacio_id and nombre_normalizado = privado.normalizar(v_nombre);

  if p_registro_id is not null then
    perform privado.bloquear_registro(p_registro_id);
    select * into v_registro from public.registros
    where id = p_registro_id and listado_id = p_listado_id;
    if not found then
      raise exception 'Este registro ya no está disponible.' using errcode = 'P0002';
    end if;
    v_antes := privado.foto_registro(p_registro_id);

    -- Corrige la escritura, o renombra a quien solo aparece en este registro.
    if v_cliente_id = v_registro.cliente_id or (
      v_cliente_id is null and not exists (
        select from public.registros
        where cliente_id = v_registro.cliente_id and id <> p_registro_id
      )
    ) then
      v_cliente_id := v_registro.cliente_id;
      update public.clientes set nombre = v_nombre where id = v_cliente_id and nombre <> v_nombre;
    end if;
  end if;

  if v_cliente_id is null then
    insert into public.clientes (espacio_id, nombre, creado_por)
    values (v_espacio_id, v_nombre, v_autor)
    on conflict (espacio_id, nombre_normalizado) do nothing;
    select id into strict v_cliente_id from public.clientes
    where espacio_id = v_espacio_id and nombre_normalizado = privado.normalizar(v_nombre);
  end if;

  if p_registro_id is null then
    insert into public.registros (espacio_id, listado_id, cliente_id, creado_por)
    values (v_espacio_id, p_listado_id, v_cliente_id, v_autor)
    on conflict (listado_id, cliente_id) do nothing;
    select * into strict v_registro from public.registros
    where listado_id = p_listado_id and cliente_id = v_cliente_id;
    perform privado.bloquear_registro(v_registro.id);
    select coalesce(max(posicion), 0) into v_posicion
    from public.productos where registro_id = v_registro.id;
  else
    if exists (
      select from public.registros
      where listado_id = p_listado_id and cliente_id = v_cliente_id and id <> p_registro_id
    ) then
      raise exception 'Esta persona ya tiene un registro en el listado.' using errcode = '23505';
    end if;
    update public.registros set cliente_id = v_cliente_id
    where id = p_registro_id and cliente_id <> v_cliente_id;

    delete from public.productos p
    where p.registro_id = p_registro_id and not exists (
      select from jsonb_array_elements(p_productos) e where e ->> 'id' = p.id::text
    );
    update public.productos p
    set concepto = btrim(n.concepto), monto = n.monto, peso_oz = n.peso_oz,
      cantidad = n.cantidad, posicion = n.posicion
    from rows from (
      jsonb_to_recordset(p_productos)
        as (id uuid, concepto text, monto bigint, peso_oz numeric, cantidad numeric)
    ) with ordinality as n (id, concepto, monto, peso_oz, cantidad, posicion)
    where p.id = n.id and p.registro_id = p_registro_id;
  end if;

  -- Un id que no es de este registro se trata como producto nuevo.
  insert into public.productos
    (espacio_id, registro_id, posicion, concepto, monto, peso_oz, cantidad, registrado_por)
  select v_espacio_id, v_registro.id, v_posicion + n.posicion, btrim(n.concepto), n.monto,
    n.peso_oz, n.cantidad, v_autor
  from rows from (
    jsonb_to_recordset(p_productos)
      as (id uuid, concepto text, monto bigint, peso_oz numeric, cantidad numeric)
  ) with ordinality as n (id, concepto, monto, peso_oz, cantidad, posicion)
  where p_registro_id is null or not exists (
    select from public.productos p where p.id = n.id and p.registro_id = p_registro_id
  );

  if privado.verificar_saldo(v_registro.id) is not null and v_antes is not null then
    insert into public.registro_cambios (espacio_id, registro_id, autor_id, antes, despues)
    values (v_espacio_id, v_registro.id, v_autor, v_antes, privado.foto_registro(v_registro.id));
  end if;
  return v_registro.id;
end;
$$;
comment on function public.guardar_persona is
  'Añade productos a una persona del listado, o reemplaza su registro si se indica p_registro_id. p_productos: [{id?, concepto, monto, peso_oz?, cantidad?}].';

-- Pagos -----------------------------------------------------------------

create function public.registrar_pago(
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
  select id into v_metodo_id from public.metodos_pago where nombre = p_metodo and activo;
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
comment on function public.registrar_pago is
  'Registra un abono, o todo el saldo si p_monto es null. Repetir la misma p_clave devuelve el pago original.';

-- Entregas --------------------------------------------------------------

create function privado.mover_dinero(
  p_accion text, -- 'entregar' o 'confirmar'
  p_registro_ids uuid[],
  p_monto bigint,
  p_cobrador_id uuid,
  p_clave uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_espacio_id uuid;
  v_actor public.responsables;
  v_id uuid;
  v_previo bigint;
  v_restante bigint := p_monto;
  v_usado bigint;
  v_partida record;
begin
  if p_clave is null then
    raise exception 'Falta la clave que evita movimientos duplicados.' using errcode = '22023';
  end if;
  select espacio_id into v_espacio_id from public.registros where id = any (p_registro_ids) limit 1;
  v_actor := privado.exigir_responsable(v_espacio_id);
  if p_accion = 'confirmar' then
    perform privado.exigir_admin(v_espacio_id);
  end if;

  -- Siempre en el mismo orden, para que dos entregas simultáneas no se bloqueen entre sí.
  perform privado.bloquear_registro(id) from (
    select id from public.registros
    where id = any (p_registro_ids) and espacio_id = v_espacio_id
    order by id
  ) r;

  if p_accion = 'entregar' then
    select id, (select sum(monto) from public.entrega_partidas where entrega_id = e.id)
    into v_id, v_previo from public.entregas e
    where espacio_id = v_espacio_id and clave_idempotencia = p_clave;
  else
    select id, (select sum(monto) from public.confirmacion_partidas where confirmacion_id = c.id)
    into v_id, v_previo from public.confirmaciones c
    where espacio_id = v_espacio_id and clave_idempotencia = p_clave;
  end if;
  if found then
    if v_previo <> p_monto then
      raise exception 'La clave ya se usó en otro movimiento.' using errcode = '23505';
    end if;
    return v_id;
  end if;

  if p_accion = 'entregar' then
    insert into public.entregas (espacio_id, registrado_por, clave_idempotencia)
    values (v_espacio_id, v_actor.id, p_clave) returning id into v_id;
  else
    insert into public.confirmaciones (espacio_id, registrado_por, clave_idempotencia)
    values (v_espacio_id, v_actor.id, p_clave) returning id into v_id;
  end if;

  for v_partida in
    with propios as (
      select dp.* from public.dinero_pagos dp
      join public.pagos p on p.id = dp.pago_id
      where dp.registro_id = any (p_registro_ids)
        and dp.espacio_id = v_espacio_id
        and p.rol_receptor = 'Cobrador'
        and (p_cobrador_id is null or dp.receptor_id = p_cobrador_id)
        and (v_actor.rol = 'Administrador' or dp.receptor_id = v_actor.id)
    )
    -- Al confirmar, primero lo que ya se reportó como entregado.
    select ep.entrega_id, ep.pago_id, ep.monto - coalesce(c.monto, 0) as monto, e.fecha, 1 as orden
    from propios
    join public.entrega_partidas ep on ep.pago_id = propios.pago_id
    join public.entregas e on e.id = ep.entrega_id and e.anulado_en is null
    left join lateral (
      select sum(cp.monto)::bigint as monto from public.confirmacion_partidas cp
      where cp.entrega_id = ep.entrega_id and cp.pago_id = ep.pago_id
    ) c on true
    where p_accion = 'confirmar' and ep.monto > coalesce(c.monto, 0)
    union all
    select null, pago_id, sin_entregar, fecha, 2 from propios where sin_entregar > 0
    order by orden, fecha, pago_id
  loop
    exit when v_restante <= 0;
    v_usado := least(v_partida.monto, coalesce(v_restante, v_partida.monto));
    v_restante := v_restante - v_usado;
    if p_accion = 'entregar' then
      insert into public.entrega_partidas (entrega_id, pago_id, espacio_id, monto)
      values (v_id, v_partida.pago_id, v_espacio_id, v_usado);
    else
      insert into public.confirmacion_partidas (confirmacion_id, entrega_id, pago_id, espacio_id, monto)
      values (v_id, v_partida.entrega_id, v_partida.pago_id, v_espacio_id, v_usado);
    end if;
  end loop;

  if p_monto <= 0 or v_restante > 0 or v_usado is null then
    raise exception 'El monto no puede superar lo que queda por entregar o confirmar.'
      using errcode = '23514';
  end if;
  return v_id;
end;
$$;

create function public.registrar_entrega(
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
  select privado.mover_dinero('entregar', p_registro_ids, p_monto, p_cobrador_id, p_clave);
$$;
comment on function public.registrar_entrega is
  'Agrupa en una entrega el dinero que tienen los cobradores. Sin p_monto entrega todo. Un cobrador solo entrega lo suyo.';

create function public.confirmar_recepcion(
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
  select privado.mover_dinero('confirmar', p_registro_ids, p_monto, p_cobrador_id, p_clave);
$$;
comment on function public.confirmar_recepcion is
  'Un administrador confirma el dinero recibido, primero el de entregas ya reportadas. Sin p_monto confirma todo.';

-- Anulaciones -----------------------------------------------------------

create function public.anular_pago(p_pago_id uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := privado.exigir_admin((select espacio_id from public.pagos where id = p_pago_id));
begin
  update public.pagos
  set anulado_en = now(), anulado_por = v_admin, motivo_anulacion = btrim(p_motivo)
  where id = p_pago_id;
end;
$$;

create function public.anular_entrega(p_entrega_id uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := privado.exigir_admin(
    (select espacio_id from public.entregas where id = p_entrega_id)
  );
begin
  update public.entregas
  set anulado_en = now(), anulado_por = v_admin, motivo_anulacion = btrim(p_motivo)
  where id = p_entrega_id;
end;
$$;

create function public.anular_movimiento(p_movimiento_id uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := privado.exigir_admin(
    (select espacio_id from public.movimientos where id = p_movimiento_id)
  );
begin
  update public.movimientos
  set anulado_en = now(), anulado_por = v_admin, motivo_anulacion = btrim(p_motivo)
  where id = p_movimiento_id;
end;
$$;
