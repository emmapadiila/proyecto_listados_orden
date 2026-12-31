-- Rastro técnico de cada alta, cambio y eliminación. Lo escriben los disparadores.

create table public.auditoria (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null,
  tabla text not null,
  fila_id uuid not null,
  accion text not null check (accion in ('INSERT', 'UPDATE', 'DELETE')),
  antes jsonb,
  despues jsonb,
  -- Sin claves foráneas: el rastro sobrevive a lo que describe.
  responsable_id uuid,
  usuario_id uuid,
  creado_en timestamptz not null default clock_timestamp()
);
create index auditoria_espacio_idx on public.auditoria (espacio_id, creado_en desc);
create index auditoria_fila_idx on public.auditoria (fila_id, creado_en desc);

create function privado.auditar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_antes jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_despues jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_fila jsonb := coalesce(v_despues, v_antes);
  v_espacio uuid := coalesce(v_fila ->> 'espacio_id', v_fila ->> 'id')::uuid;
begin
  -- actualizado_en cambia al bloquear el registro: no es un cambio de datos.
  if tg_op = 'UPDATE' and v_antes - 'actualizado_en' = v_despues - 'actualizado_en' then
    return null;
  end if;
  insert into public.auditoria
    (espacio_id, tabla, fila_id, accion, antes, despues, responsable_id, usuario_id)
  values (
    v_espacio, tg_table_name, (v_fila ->> 'id')::uuid, tg_op, v_antes, v_despues,
    privado.mi_responsable(v_espacio), (select auth.uid())
  );
  return null;
end;
$$;

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array[
    'espacios', 'responsables', 'categorias', 'listados', 'clientes', 'registros',
    'productos', 'pagos', 'entregas', 'confirmaciones', 'movimientos'
  ] loop
    execute format(
      'create trigger auditar after insert or update or delete on public.%I
         for each row execute function privado.auditar()', v_tabla);
  end loop;
end;
$$;

create trigger impedir_cambios before update or delete on public.auditoria
  for each row execute function privado.impedir_cambios();
create trigger impedir_vaciado before truncate on public.auditoria
  for each statement execute function privado.impedir_cambios();
