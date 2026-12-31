-- Reglas que se cumplen siempre, venga el cambio de donde venga.

-- Autor automático. Sin sesión (datos de prueba, tareas de servidor) se respeta el valor dado.
create function privado.asignar_autor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_autor uuid;
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  v_autor := privado.mi_responsable(new.espacio_id);
  if v_autor is null then
    raise exception 'No perteneces a este espacio.' using errcode = '42501';
  end if;
  if tg_table_name = 'movimientos' then
    new.registrado_por := v_autor;
  else
    new.creado_por := v_autor;
  end if;
  return new;
end;
$$;

create trigger asignar_autor before insert on public.listados
  for each row execute function privado.asignar_autor();
create trigger asignar_autor before insert on public.movimientos
  for each row execute function privado.asignar_autor();

-- Todas las operaciones de dinero de un registro pasan por esta fila, una a la vez.
-- Es una escritura real: con aislamiento más estricto, el conflicto también se detecta.
create function privado.bloquear_registro(p_registro_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.registros set actualizado_en = clock_timestamp() where id = p_registro_id;
$$;

create function privado.verificar_saldo(p_registro_id uuid)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_debe bigint;
begin
  perform privado.bloquear_registro(p_registro_id);
  select debe into v_debe from public.saldos_registros where registro_id = p_registro_id;
  if v_debe < 0 then
    raise exception 'Lo pagado no puede superar el total de la persona.' using errcode = '23514';
  end if;
  return v_debe;
end;
$$;

create function privado.preparar_pago()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- El rol se copia del receptor: nunca se acepta el que envíe la aplicación.
  select rol into new.rol_receptor from public.responsables where id = new.receptor_id;
  return new;
end;
$$;

create function privado.revisar_pago()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if privado.verificar_saldo(new.registro_id) > 0 and new.tipo = 'completo' then
    raise exception 'Un pago completo debe cubrir todo el saldo.' using errcode = '23514';
  end if;
  return null;
end;
$$;

create trigger preparar_pago before insert on public.pagos
  for each row execute function privado.preparar_pago();
create trigger revisar_pago after insert on public.pagos
  for each row execute function privado.revisar_pago();

-- Diferido: una edición puede cambiar varios productos antes de cuadrar.
create function privado.revisar_producto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform privado.verificar_saldo(old.registro_id);
  end if;
  return null;
end;
$$;

create constraint trigger revisar_producto
  after update or delete on public.productos
  deferrable initially deferred
  for each row execute function privado.revisar_producto();

create function privado.revisar_partida()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pago public.pagos;
  v_disponible bigint;
begin
  select * into strict v_pago from public.pagos where id = new.pago_id;
  perform privado.bloquear_registro(v_pago.registro_id);

  if v_pago.rol_receptor <> 'Cobrador' then
    raise exception 'El dinero que recibió un administrador no se entrega.' using errcode = '23514';
  end if;

  -- Después de insertar, ninguna parte puede quedar en negativo.
  select least(sin_entregar, por_confirmar) into v_disponible
  from public.dinero_pagos where pago_id = new.pago_id;
  if v_disponible is null then
    raise exception 'El pago está anulado.' using errcode = '23514';
  end if;

  if tg_table_name = 'confirmacion_partidas' and new.entrega_id is not null then
    if exists (
      select from public.entregas where id = new.entrega_id and anulado_en is not null
    ) then
      raise exception 'La entrega está anulada.' using errcode = '23514';
    end if;
    select least(v_disponible, ep.monto - (
      select sum(cp.monto) from public.confirmacion_partidas cp
      where cp.entrega_id = ep.entrega_id and cp.pago_id = ep.pago_id
    )) into v_disponible
    from public.entrega_partidas ep
    where ep.entrega_id = new.entrega_id and ep.pago_id = new.pago_id;
  end if;

  if v_disponible < 0 then
    raise exception 'El monto supera lo que queda por entregar o confirmar.' using errcode = '23514';
  end if;
  return null;
end;
$$;

create trigger revisar_partida after insert on public.entrega_partidas
  for each row execute function privado.revisar_partida();
create trigger revisar_partida after insert on public.confirmacion_partidas
  for each row execute function privado.revisar_partida();

create function privado.revisar_confirmacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select from public.responsables where id = new.registrado_por and rol = 'Administrador'
  ) then
    raise exception 'Solo un administrador puede confirmar que recibió dinero.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger revisar_confirmacion before insert on public.confirmaciones
  for each row execute function privado.revisar_confirmacion();

-- El dinero no se borra ni se edita. Un error se corrige anulando, una sola vez y con motivo.
create function privado.solo_anular()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_anulacion constant text[] := array['anulado_en', 'anulado_por', 'motivo_anulacion'];
begin
  if tg_op <> 'UPDATE'
    or old.anulado_en is not null
    or new.anulado_en is null
    or to_jsonb(new) - c_anulacion <> to_jsonb(old) - c_anulacion
  then
    raise exception 'Los movimientos de dinero no se modifican ni se eliminan: se anulan.'
      using errcode = '42501';
  end if;

  if tg_table_name = 'pagos' then
    perform privado.bloquear_registro(old.registro_id);
    if exists (
      select from public.entrega_partidas ep
      join public.entregas e on e.id = ep.entrega_id
      where ep.pago_id = old.id and e.anulado_en is null
    ) or exists (select from public.confirmacion_partidas where pago_id = old.id) then
      raise exception 'No se puede anular: el dinero de este pago ya se entregó o se confirmó.'
        using errcode = '23514';
    end if;
  elsif tg_table_name = 'entregas' then
    perform privado.bloquear_registro(registro_id) from (
      select distinct p.registro_id
      from public.entrega_partidas ep
      join public.pagos p on p.id = ep.pago_id
      where ep.entrega_id = old.id
      order by p.registro_id
    ) r;
    if exists (select from public.confirmacion_partidas where entrega_id = old.id) then
      raise exception 'No se puede anular: ya se confirmó parte de esta entrega.'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create function privado.impedir_cambios()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Los datos de % no se modifican ni se eliminan.', tg_table_name
    using errcode = '42501';
end;
$$;

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array['pagos', 'entregas', 'movimientos'] loop
    execute format(
      'create trigger solo_anular before update or delete on public.%I
         for each row execute function privado.solo_anular()', v_tabla);
  end loop;
  foreach v_tabla in array array[
    'entrega_partidas', 'confirmaciones', 'confirmacion_partidas', 'registro_cambios'
  ] loop
    execute format(
      'create trigger impedir_cambios before update or delete on public.%I
         for each row execute function privado.impedir_cambios()', v_tabla);
  end loop;
  foreach v_tabla in array array[
    'pagos', 'entregas', 'movimientos', 'entrega_partidas', 'confirmaciones',
    'confirmacion_partidas', 'registro_cambios'
  ] loop
    execute format(
      'create trigger impedir_vaciado before truncate on public.%I
         for each statement execute function privado.impedir_cambios()', v_tabla);
  end loop;
end;
$$;

-- Un espacio nunca se queda sin un administrador que pueda entrar.
create function privado.exigir_administrador()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.rol = 'Administrador' and old.activo
    and (new.rol <> 'Administrador' or not new.activo)
  then
    -- Escritura real, sin cambiar el dato: dos degradaciones simultáneas van en fila.
    update public.espacios set nombre = nombre where id = new.espacio_id;
    if not exists (
      select from public.responsables
      where espacio_id = new.espacio_id
        and rol = 'Administrador' and activo and usuario_id is not null
    ) then
      raise exception 'Debe quedar al menos un administrador con cuenta.' using errcode = '23514';
    end if;
  end if;
  return null;
end;
$$;

create trigger exigir_administrador after update of rol, activo on public.responsables
  for each row execute function privado.exigir_administrador();
