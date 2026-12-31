-- Permisos y Row Level Security. Sin sesión no se ve nada; con sesión, solo el propio espacio.

-- Supabase concede permisos amplios por defecto: se retiran y se dan los justos.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema privado from public;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;

-- Lectura -----------------------------------------------------------------

grant usage on schema privado to authenticated, service_role;
grant execute on function
  privado.normalizar(text),
  privado.mis_espacios(),
  privado.espacios_que_administro(),
  privado.mi_responsable(uuid)
to authenticated, service_role;

grant select on all tables in schema public to authenticated;
grant select, insert, update on all tables in schema public to service_role;

do $$
declare
  v_tabla text;
begin
  for v_tabla in
    select tablename from pg_catalog.pg_tables where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security', v_tabla);
  end loop;

  foreach v_tabla in array array[
    'responsables', 'categorias', 'listados', 'clientes', 'registros', 'productos',
    'registro_cambios', 'pagos', 'entregas', 'entrega_partidas', 'confirmaciones',
    'confirmacion_partidas', 'movimientos'
  ] loop
    execute format(
      'create policy "Leer lo de mi espacio" on public.%I for select to authenticated
         using (espacio_id in (select privado.mis_espacios()))', v_tabla);
  end loop;
end;
$$;

create policy "Leer mis espacios" on public.espacios for select to authenticated
  using (id in (select privado.mis_espacios()));
create policy "Leer los métodos de pago" on public.metodos_pago for select to authenticated
  using (true);
create policy "Leer la auditoría como administrador" on public.auditoria for select to authenticated
  using (espacio_id in (select privado.espacios_que_administro()));

-- Escritura directa: solo datos que no mueven dinero, y solo las columnas indicadas --------

grant update (nombre) on public.espacios to authenticated;
create policy "Renombrar como administrador" on public.espacios for update to authenticated
  using (id in (select privado.espacios_que_administro()))
  with check (id in (select privado.espacios_que_administro()));

grant insert (espacio_id, nombre, rol, correo) on public.responsables to authenticated;
grant update (nombre, rol, correo, activo) on public.responsables to authenticated;
create policy "Crear como administrador" on public.responsables for insert to authenticated
  with check (espacio_id in (select privado.espacios_que_administro()));
create policy "Editar como administrador" on public.responsables for update to authenticated
  using (espacio_id in (select privado.espacios_que_administro()))
  with check (espacio_id in (select privado.espacios_que_administro()));

grant insert (espacio_id, nombre) on public.categorias to authenticated;
grant update (nombre), delete on public.categorias to authenticated;
create policy "Crear en mi espacio" on public.categorias for insert to authenticated
  with check (espacio_id in (select privado.mis_espacios()));
create policy "Editar en mi espacio" on public.categorias for update to authenticated
  using (espacio_id in (select privado.mis_espacios()))
  with check (espacio_id in (select privado.mis_espacios()));
create policy "Eliminar como administrador" on public.categorias for delete to authenticated
  using (espacio_id in (select privado.espacios_que_administro()));

-- La clase no se edita: convertir ventas en préstamos cambiaría los ingresos.
grant insert (espacio_id, categoria_id, nombre, clase, precio, unidad) on public.listados to authenticated;
grant update (categoria_id, nombre, precio, unidad) on public.listados to authenticated;
create policy "Crear en mi espacio" on public.listados for insert to authenticated
  with check (espacio_id in (select privado.mis_espacios()));
create policy "Editar en mi espacio" on public.listados for update to authenticated
  using (espacio_id in (select privado.mis_espacios()))
  with check (espacio_id in (select privado.mis_espacios()));

grant insert (espacio_id, tipo, titulo, monto, clave_idempotencia) on public.movimientos to authenticated;
create policy "Crear en mi espacio" on public.movimientos for insert to authenticated
  with check (espacio_id in (select privado.mis_espacios()));

-- El resto solo se escribe mediante estas operaciones.
grant execute on function
  public.crear_espacio(text, text),
  public.vincular_mi_cuenta(),
  public.guardar_persona(uuid, text, jsonb, uuid),
  public.registrar_pago(uuid, bigint, text, uuid, uuid, timestamptz),
  public.registrar_entrega(uuid[], uuid, bigint, uuid),
  public.confirmar_recepcion(uuid[], uuid, bigint, uuid),
  public.anular_pago(uuid, text),
  public.anular_entrega(uuid, text),
  public.anular_movimiento(uuid, text)
to authenticated;
