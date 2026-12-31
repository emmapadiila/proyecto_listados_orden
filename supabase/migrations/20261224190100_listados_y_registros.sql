-- Listados, clientes y lo que cada cliente compró o recibió prestado.
-- Las claves foráneas incluyen espacio_id: es imposible enlazar datos de dos negocios.

create table public.listados (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.espacios (id) on delete restrict,
  categoria_id uuid,
  nombre text not null check (btrim(nombre) <> '' and char_length(nombre) <= 64),
  clase public.clase_listado not null,
  precio bigint check (precio between 1 and 99999999999),
  unidad public.unidad_precio not null default 'libra',
  creado_en timestamptz not null default now(),
  creado_por uuid not null,
  unique (espacio_id, id),
  foreign key (espacio_id, categoria_id) references public.categorias (espacio_id, id)
    on delete set null (categoria_id),
  foreign key (espacio_id, creado_por) references public.responsables (espacio_id, id),
  constraint precio_solo_en_ventas check (clase = 'venta' or precio is null)
);
create index listados_espacio_idx on public.listados (espacio_id, creado_en desc);
create index listados_categoria_idx on public.listados (categoria_id);

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.espacios (id) on delete restrict,
  nombre text not null check (btrim(nombre) <> '' and char_length(nombre) <= 80),
  nombre_normalizado text not null generated always as (privado.normalizar(nombre)) stored,
  creado_en timestamptz not null default now(),
  creado_por uuid not null,
  unique (espacio_id, id),
  unique (espacio_id, nombre_normalizado),
  foreign key (espacio_id, creado_por) references public.responsables (espacio_id, id)
);

create table public.registros (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null,
  listado_id uuid not null,
  cliente_id uuid not null,
  creado_en timestamptz not null default now(),
  creado_por uuid not null,
  actualizado_en timestamptz not null default now(),
  unique (espacio_id, id),
  unique (listado_id, cliente_id),
  foreign key (espacio_id, listado_id) references public.listados (espacio_id, id),
  foreign key (espacio_id, cliente_id) references public.clientes (espacio_id, id),
  foreign key (espacio_id, creado_por) references public.responsables (espacio_id, id)
);
create index registros_cliente_idx on public.registros (cliente_id);
create index registros_espacio_idx on public.registros (espacio_id);

create table public.productos (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null,
  registro_id uuid not null,
  posicion integer not null default 1,
  concepto text not null check (btrim(concepto) <> '' and char_length(concepto) <= 80),
  monto bigint not null check (monto between 1 and 99999999999),
  peso_oz numeric(14, 6) check (peso_oz > 0 and peso_oz <= 16000000),
  peso_libras integer generated always as (floor(peso_oz / 16)::integer) stored,
  peso_onzas numeric(8, 6) generated always as (peso_oz % 16) stored,
  cantidad numeric(9, 3) check (cantidad > 0),
  creado_en timestamptz not null default now(),
  registrado_por uuid not null,
  foreign key (espacio_id, registro_id) references public.registros (espacio_id, id),
  foreign key (espacio_id, registrado_por) references public.responsables (espacio_id, id)
);
create index productos_registro_idx on public.productos (registro_id, posicion);
create index productos_espacio_idx on public.productos (espacio_id);

create table public.registro_cambios (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null,
  registro_id uuid not null,
  autor_id uuid not null,
  creado_en timestamptz not null default now(),
  antes jsonb not null,
  despues jsonb not null,
  foreign key (espacio_id, registro_id) references public.registros (espacio_id, id),
  foreign key (espacio_id, autor_id) references public.responsables (espacio_id, id)
);
create index registro_cambios_registro_idx on public.registro_cambios (registro_id, creado_en desc);
create index registro_cambios_espacio_idx on public.registro_cambios (espacio_id);
