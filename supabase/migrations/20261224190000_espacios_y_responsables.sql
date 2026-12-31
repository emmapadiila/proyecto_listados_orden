-- Negocios (espacios), personas que cobran y catálogos.

create schema if not exists privado;
comment on schema privado is 'Funciones internas. No se expone en la API de Supabase.';

create type public.rol_responsable as enum ('Administrador', 'Cobrador');
create type public.clase_listado as enum ('venta', 'prestamo');
create type public.unidad_precio as enum ('libra', 'unidad');
create type public.tipo_pago as enum ('completo', 'abono');
create type public.tipo_movimiento as enum ('gasto', 'ingreso');

-- Texto comparable: sin tildes, mayúsculas ni espacios repetidos. Equivale a normalizar() del frontend.
create function privado.normalizar(p_texto text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select btrim(
    regexp_replace(
      lower(regexp_replace(normalize(p_texto, nfd), '[\u0300-\u036f]', '', 'g')),
      '\s+', ' ', 'g'
    )
  );
$$;

create table public.espacios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (btrim(nombre) <> '' and char_length(nombre) <= 80),
  creado_en timestamptz not null default now()
);

create table public.responsables (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.espacios (id) on delete restrict,
  usuario_id uuid references auth.users (id) on delete set null,
  nombre text not null check (btrim(nombre) <> '' and char_length(nombre) <= 64),
  rol public.rol_responsable not null default 'Cobrador',
  correo text check (correo = lower(btrim(correo)) and correo like '%_@_%'),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  unique (espacio_id, id),
  unique (espacio_id, usuario_id),
  unique (espacio_id, correo)
);
create index responsables_usuario_idx on public.responsables (usuario_id);

create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.espacios (id) on delete restrict,
  nombre text not null check (btrim(nombre) <> '' and char_length(nombre) <= 40),
  nombre_normalizado text not null generated always as (privado.normalizar(nombre)) stored,
  creado_en timestamptz not null default now(),
  unique (espacio_id, id),
  unique (espacio_id, nombre_normalizado)
);

create table public.metodos_pago (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique check (btrim(nombre) <> ''),
  posicion smallint not null,
  activo boolean not null default true
);

-- Forman parte de la aplicación, no son datos de prueba.
insert into public.metodos_pago (id, nombre, posicion) values
  ('a0000000-0000-4000-8000-000000000001', 'Efectivo', 1),
  ('a0000000-0000-4000-8000-000000000002', 'Nequi', 2),
  ('a0000000-0000-4000-8000-000000000003', 'Daviplata', 3),
  ('a0000000-0000-4000-8000-000000000004', 'Transferencia', 4),
  ('a0000000-0000-4000-8000-000000000005', 'Otro', 5);

-- Identidad: a qué espacios pertenece la sesión y con qué responsable actúa.
-- SECURITY DEFINER evita que las políticas de `responsables` se llamen a sí mismas.

create function privado.mis_espacios()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select espacio_id from public.responsables
  where usuario_id = (select auth.uid()) and activo;
$$;

create function privado.espacios_que_administro()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select espacio_id from public.responsables
  where usuario_id = (select auth.uid()) and activo and rol = 'Administrador';
$$;

create function privado.mi_responsable(p_espacio_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.responsables
  where espacio_id = p_espacio_id and usuario_id = (select auth.uid()) and activo;
$$;
