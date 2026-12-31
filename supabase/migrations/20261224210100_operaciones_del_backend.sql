-- Todas las altas pasan por una función con clave, para que repetir una solicitud no duplique nada.

drop function public.crear_espacio(text, text);
drop function public.guardar_persona(uuid, text, jsonb, uuid);
revoke insert on public.listados, public.movimientos, public.responsables from authenticated;
drop policy "Crear en mi espacio" on public.listados;
drop policy "Crear en mi espacio" on public.movimientos;
drop policy "Crear como administrador" on public.responsables;

create function public.crear_espacio(p_nombre text, p_nombre_responsable text, p_clave uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := privado.reservar_operacion(
    p_clave, 'crear_espacio', jsonb_build_array(p_nombre, p_nombre_responsable)
  );
begin
  if v_id is not null then
    return v_id;
  end if;
  insert into public.espacios (nombre) values (btrim(p_nombre)) returning id into v_id;
  insert into public.responsables (espacio_id, usuario_id, nombre, rol)
  values (v_id, (select auth.uid()), btrim(p_nombre_responsable), 'Administrador');
  return privado.terminar_operacion(p_clave, v_id);
end;
$$;

create function public.crear_responsable(
  p_espacio_id uuid,
  p_nombre text,
  p_rol public.rol_responsable,
  p_correo text,
  p_clave uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform privado.exigir_admin(p_espacio_id);
  v_id := privado.reservar_operacion(
    p_clave, 'crear_responsable', jsonb_build_array(p_espacio_id, p_nombre, p_rol, p_correo)
  );
  if v_id is not null then
    return v_id;
  end if;
  insert into public.responsables (espacio_id, nombre, rol, correo)
  values (p_espacio_id, btrim(p_nombre), p_rol, nullif(lower(btrim(p_correo)), ''))
  returning id into v_id;
  return privado.terminar_operacion(p_clave, v_id);
end;
$$;

create function public.crear_listado(
  p_espacio_id uuid,
  p_nombre text,
  p_clase public.clase_listado,
  p_clave uuid,
  p_precio bigint default null,
  p_unidad public.unidad_precio default 'libra',
  p_categoria_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform privado.exigir_responsable(p_espacio_id);
  v_id := privado.reservar_operacion(p_clave, 'crear_listado', jsonb_build_array(
    p_espacio_id, p_nombre, p_clase, p_precio, p_unidad, p_categoria_id
  ));
  if v_id is not null then
    return v_id;
  end if;
  insert into public.listados (espacio_id, nombre, clase, precio, unidad, categoria_id)
  values (p_espacio_id, btrim(p_nombre), p_clase, p_precio, p_unidad, p_categoria_id)
  returning id into v_id;
  return privado.terminar_operacion(p_clave, v_id);
end;
$$;

create function public.archivar_listado(p_listado_id uuid, p_archivar boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := privado.exigir_admin(
    (select espacio_id from public.listados where id = p_listado_id)
  );
begin
  -- Repetirlo no cambia la fecha ni el autor originales.
  update public.listados
  set archivado_en = case when p_archivar then now() end,
    archivado_por = case when p_archivar then v_admin end
  where id = p_listado_id and (archivado_en is null) = p_archivar;
end;
$$;
comment on function public.archivar_listado is
  'Archiva (true) o restaura (false). Archivado, el listado conserva todo y no admite cambios ni pagos.';

create function public.registrar_movimiento(
  p_espacio_id uuid,
  p_tipo public.tipo_movimiento,
  p_titulo text,
  p_monto bigint,
  p_clave uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform privado.exigir_responsable(p_espacio_id);
  v_id := privado.reservar_operacion(
    p_clave, 'registrar_movimiento', jsonb_build_array(p_espacio_id, p_tipo, p_titulo, p_monto)
  );
  if v_id is not null then
    return v_id;
  end if;
  insert into public.movimientos (espacio_id, tipo, titulo, monto, clave_idempotencia)
  values (p_espacio_id, p_tipo, btrim(p_titulo), p_monto, p_clave) returning id into v_id;
  return privado.terminar_operacion(p_clave, v_id);
end;
$$;

-- Personas ----------------------------------------------------------------------

-- Valor según el precio del listado y su medida. Null si falta alguno de los dos.
create function privado.cotizar(p_listado_id uuid, p_peso_oz numeric, p_cantidad numeric)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select round(case unidad when 'libra' then precio * p_peso_oz / 16 else precio * p_cantidad end)::bigint
  from public.listados where id = p_listado_id;
$$;

create function public.guardar_persona(
  p_listado_id uuid,
  p_nombre text,
  p_productos jsonb,
  p_clave uuid,
  p_registro_id uuid default null,
  p_fecha_devolucion date default null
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
  v_previo uuid;
  v_registro public.registros;
  v_cliente_id uuid;
  v_productos jsonb;
  v_antes jsonb;
  v_posicion integer := 0;
begin
  select espacio_id into v_espacio_id from public.listados where id = p_listado_id;
  v_autor := (privado.exigir_responsable(v_espacio_id)).id;
  v_previo := privado.reservar_operacion(p_clave, 'guardar_persona', jsonb_build_array(
    p_listado_id, p_nombre, p_productos, p_registro_id, p_fecha_devolucion
  ));
  if v_previo is not null then
    return v_previo;
  end if;

  if coalesce(v_nombre, '') = '' then
    raise exception 'Escribe el nombre de la persona.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_productos) is distinct from 'array'
    or jsonb_array_length(p_productos) not between 1 and 200
  then
    raise exception 'Incluye entre 1 y 200 productos.' using errcode = '22023';
  end if;

  -- Sin monto, se calcula con el precio del listado. Un monto escrito a mano se respeta.
  select jsonb_agg(
    e || jsonb_build_object('monto', coalesce(
      (e ->> 'monto')::bigint,
      privado.cotizar(p_listado_id, (e ->> 'peso_oz')::numeric, (e ->> 'cantidad')::numeric)
    )) order by orden
  ) into v_productos
  from jsonb_array_elements(p_productos) with ordinality as t (e, orden);
  if exists (
    select from jsonb_array_elements(v_productos) e
    where coalesce((e ->> 'monto')::bigint, 0) not between 1 and 99999999999
  ) then
    raise exception 'Revisa el valor de los productos: escríbelo, o indica la medida si el listado tiene precio.'
      using errcode = '22023';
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
    insert into public.registros (espacio_id, listado_id, cliente_id, creado_por, fecha_devolucion)
    values (v_espacio_id, p_listado_id, v_cliente_id, v_autor, p_fecha_devolucion)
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
      select from jsonb_array_elements(v_productos) e where e ->> 'id' = p.id::text
    );
    update public.productos p
    set concepto = btrim(n.concepto), monto = n.monto, peso_oz = n.peso_oz,
      cantidad = n.cantidad, posicion = n.posicion
    from rows from (
      jsonb_to_recordset(v_productos)
        as (id uuid, concepto text, monto bigint, peso_oz numeric, cantidad numeric)
    ) with ordinality as n (id, concepto, monto, peso_oz, cantidad, posicion)
    where p.id = n.id and p.registro_id = p_registro_id;
  end if;

  -- Sin fecha se conserva la que hubiera. Para quitarla está fijar_devolucion.
  update public.registros set fecha_devolucion = p_fecha_devolucion
  where id = v_registro.id and fecha_devolucion is distinct from p_fecha_devolucion
    and p_fecha_devolucion is not null;

  -- Un id que no es de este registro se trata como producto nuevo.
  insert into public.productos
    (espacio_id, registro_id, posicion, concepto, monto, peso_oz, cantidad, registrado_por)
  select v_espacio_id, v_registro.id, v_posicion + n.posicion, btrim(n.concepto), n.monto,
    n.peso_oz, n.cantidad, v_autor
  from rows from (
    jsonb_to_recordset(v_productos)
      as (id uuid, concepto text, monto bigint, peso_oz numeric, cantidad numeric)
  ) with ordinality as n (id, concepto, monto, peso_oz, cantidad, posicion)
  where p_registro_id is null or not exists (
    select from public.productos p where p.id = n.id and p.registro_id = p_registro_id
  );

  if privado.verificar_saldo(v_registro.id) is not null and v_antes is not null then
    insert into public.registro_cambios (espacio_id, registro_id, autor_id, antes, despues)
    values (v_espacio_id, v_registro.id, v_autor, v_antes, privado.foto_registro(v_registro.id));
  end if;
  return privado.terminar_operacion(p_clave, v_registro.id);
end;
$$;
comment on function public.guardar_persona is
  'Añade productos a una persona del listado, o reemplaza su registro si se indica p_registro_id. p_productos: [{id?, concepto, monto?, peso_oz?, cantidad?}].';

create function public.fijar_devolucion(p_registro_id uuid, p_fecha date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_responsable(
    (select espacio_id from public.registros where id = p_registro_id)
  );
  update public.registros set fecha_devolucion = p_fecha
  where id = p_registro_id and fecha_devolucion is distinct from p_fecha;
end;
$$;
comment on function public.fijar_devolucion is
  'Cambia la fecha acordada de un préstamo, o la quita si p_fecha es null.';

-- Importación: todas las filas o ninguna --------------------------------------------

create function public.importar_personas(
  p_listado_id uuid,
  p_filas jsonb,
  p_receptor_id uuid,
  p_clave uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_espacio_id uuid;
  v_previo uuid;
  v_fila record;
  v_registro_id uuid;
  v_saldo public.saldos_registros;
  v_productos jsonb;
  v_pago bigint;
begin
  select espacio_id into v_espacio_id from public.listados where id = p_listado_id;
  perform privado.exigir_responsable(v_espacio_id);
  v_previo := privado.reservar_operacion(
    p_clave, 'importar_personas', jsonb_build_array(p_listado_id, p_filas, p_receptor_id)
  );
  if v_previo is not null then
    return v_previo;
  end if;
  if jsonb_typeof(p_filas) is distinct from 'array'
    or jsonb_array_length(p_filas) not between 1 and 500
  then
    raise exception 'Importa entre 1 y 500 personas a la vez.' using errcode = '22023';
  end if;

  -- Una importación a la vez por listado, y los registros en el mismo orden que las entregas.
  perform pg_advisory_xact_lock(hashtextextended(p_listado_id::text, 0));
  perform privado.bloquear_registro(id) from (
    select id from public.registros where listado_id = p_listado_id order by id
  ) r;

  for v_fila in
    select f.*, privado.normalizar(f.nombre) as normalizado,
      count(*) over (partition by privado.normalizar(f.nombre)) as veces
    from jsonb_to_recordset(p_filas)
      as f (nombre text, total bigint, pagado bigint, peso_oz numeric, cantidad numeric, metodo text)
    order by normalizado
  loop
    if v_fila.veces > 1 then
      raise exception '% aparece varias veces en la importación.', v_fila.nombre using errcode = '22023';
    end if;
    if v_fila.pagado is null or v_fila.pagado < 0 or v_fila.pagado > v_fila.total then
      raise exception 'Revisa el pago de %.', v_fila.nombre using errcode = '22023';
    end if;

    v_registro_id := null;
    select r.id into v_registro_id from public.registros r
    join public.clientes c on c.id = r.cliente_id
    where r.listado_id = p_listado_id and c.nombre_normalizado = v_fila.normalizado;
    select * into v_saldo from public.saldos_registros where registro_id = v_registro_id;

    if v_registro_id is null then
      v_registro_id := public.guardar_persona(
        p_listado_id, v_fila.nombre,
        jsonb_build_array(jsonb_build_object(
          'concepto', 'Importación de WhatsApp', 'monto', v_fila.total,
          'peso_oz', v_fila.peso_oz, 'cantidad', v_fila.cantidad
        )),
        gen_random_uuid()
      );
    elsif v_saldo.total <> v_fila.total then
      -- Reparte la diferencia desde el último producto; ninguno baja de un peso.
      select jsonb_agg(jsonb_build_object(
        'id', id, 'concepto', concepto, 'peso_oz', peso_oz, 'cantidad', cantidad,
        'monto', case
          when v_fila.total >= v_saldo.total
            then monto + case when despues = 0 then v_fila.total - v_saldo.total else 0 end
          else monto - least(monto - 1, greatest(0, v_saldo.total - v_fila.total - rebajable_despues))
        end
      ) order by posicion, id) into v_productos
      from (
        select p.*,
          count(*) over siguientes as despues,
          coalesce(sum(monto - 1) over siguientes, 0)::bigint as rebajable_despues
        from public.productos p where registro_id = v_registro_id
        window siguientes as (
          order by posicion desc, id desc rows between unbounded preceding and 1 preceding
        )
      ) p;
      if v_fila.total < jsonb_array_length(v_productos) then
        raise exception 'No se pudo ajustar el total de %. Edita su registro en el listado.',
          v_fila.nombre using errcode = '22023';
      end if;
      perform public.guardar_persona(
        p_listado_id, v_saldo.cliente, v_productos, gen_random_uuid(), v_registro_id
      );
    end if;

    -- `pagado` es el acumulado: solo se registra lo que falta.
    select * into v_saldo from public.saldos_registros where registro_id = v_registro_id;
    v_pago := v_fila.pagado - v_saldo.pagado;
    if v_pago < 0 then
      raise exception '% ya tiene pagos por más de lo que indica el texto.', v_fila.nombre
        using errcode = '23514';
    elsif v_pago > 0 then
      perform public.registrar_pago(
        v_registro_id, case when v_pago < v_saldo.debe then v_pago end,
        coalesce(v_fila.metodo, 'Otro'), p_receptor_id, gen_random_uuid()
      );
    end if;
  end loop;
  return privado.terminar_operacion(p_clave, p_listado_id);
end;
$$;
comment on function public.importar_personas is
  'Importa filas [{nombre, total, pagado, peso_oz?, cantidad?, metodo?}]. pagado es el acumulado.';

-- Ajustes -----------------------------------------------------------------------------

create function public.registrar_ajuste(
  p_pago_id uuid,
  p_tipo public.tipo_ajuste,
  p_monto bigint,
  p_motivo text,
  p_clave uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_espacio_id uuid;
  v_admin uuid;
  v_id uuid;
begin
  select espacio_id into v_espacio_id from public.pagos where id = p_pago_id;
  v_admin := privado.exigir_admin(v_espacio_id);
  v_id := privado.reservar_operacion(
    p_clave, 'registrar_ajuste', jsonb_build_array(p_pago_id, p_tipo, p_monto, p_motivo)
  );
  if v_id is not null then
    return v_id;
  end if;
  insert into public.ajustes (espacio_id, pago_id, tipo, monto, motivo, registrado_por)
  values (v_espacio_id, p_pago_id, p_tipo, p_monto, btrim(p_motivo), v_admin)
  returning id into v_id;
  return privado.terminar_operacion(p_clave, v_id);
end;
$$;
comment on function public.registrar_ajuste is
  'Corrige un pago confirmado sin modificarlo: añade una diferencia (positiva o negativa) con motivo.';

-- Lectura completa, en una sola consulta: todos los datos son del mismo instante ----------------

create function public.datos_espacio(p_espacio_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'listados', (select coalesce(jsonb_agg(to_jsonb(l) order by l.creado_en desc), '[]')
      from public.listados l where l.espacio_id = p_espacio_id),
    'clientes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre)
        order by c.nombre), '[]')
      from public.clientes c where c.espacio_id = p_espacio_id),
    'registros', (select coalesce(jsonb_agg(to_jsonb(r) order by r.creado_en, r.id), '[]')
      from public.registros r where r.espacio_id = p_espacio_id),
    'productos', (select coalesce(jsonb_agg(to_jsonb(p) order by p.posicion, p.id), '[]')
      from public.productos p where p.espacio_id = p_espacio_id),
    'pagos', (select coalesce(jsonb_agg(to_jsonb(p) order by p.fecha, p.pago_id), '[]')
      from public.historial_pagos p where p.espacio_id = p_espacio_id and p.anulado_en is null),
    'cambios', (select coalesce(jsonb_agg(to_jsonb(c) order by c.creado_en, c.id), '[]')
      from public.registro_cambios c where c.espacio_id = p_espacio_id),
    'responsables', (select coalesce(jsonb_agg(to_jsonb(r) order by r.creado_en, r.nombre), '[]')
      from public.responsables r where r.espacio_id = p_espacio_id),
    'entregas', (select coalesce(jsonb_agg(to_jsonb(e) order by e.fecha, e.id), '[]')
      from public.entregas e where e.espacio_id = p_espacio_id and e.anulado_en is null),
    'entrega_partidas', (select coalesce(jsonb_agg(to_jsonb(e)), '[]')
      from public.entrega_partidas e where e.espacio_id = p_espacio_id),
    'confirmaciones', (select coalesce(jsonb_agg(to_jsonb(c) order by c.fecha, c.id), '[]')
      from public.confirmaciones c where c.espacio_id = p_espacio_id),
    'confirmacion_partidas', (select coalesce(jsonb_agg(to_jsonb(c)), '[]')
      from public.confirmacion_partidas c where c.espacio_id = p_espacio_id),
    'ajustes', (select coalesce(jsonb_agg(to_jsonb(a) order by a.fecha, a.id), '[]')
      from public.ajustes a where a.espacio_id = p_espacio_id),
    'movimientos', (select coalesce(jsonb_agg(to_jsonb(m) order by m.fecha desc, m.id), '[]')
      from public.movimientos m where m.espacio_id = p_espacio_id and m.anulado_en is null)
  );
$$;

grant execute on function
  public.crear_espacio(text, text, uuid),
  public.crear_responsable(uuid, text, public.rol_responsable, text, uuid),
  public.crear_listado(uuid, text, public.clase_listado, uuid, bigint, public.unidad_precio, uuid),
  public.archivar_listado(uuid, boolean),
  public.registrar_movimiento(uuid, public.tipo_movimiento, text, bigint, uuid),
  public.guardar_persona(uuid, text, jsonb, uuid, uuid, date),
  public.fijar_devolucion(uuid, date),
  public.importar_personas(uuid, jsonb, uuid, uuid),
  public.registrar_ajuste(uuid, public.tipo_ajuste, bigint, text, uuid),
  public.datos_espacio(uuid)
to authenticated;
