-- Dinero. `pagos` es lo que paga el cliente; entregas y confirmaciones solo
-- describen cómo ese mismo dinero pasa del cobrador al administrador.

create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null,
  registro_id uuid not null,
  tipo public.tipo_pago not null,
  monto bigint not null check (monto between 1 and 99999999999),
  metodo_pago_id uuid not null references public.metodos_pago (id),
  fecha timestamptz not null default now(),
  registrado_en timestamptz not null default now(),
  registrado_por uuid not null,
  receptor_id uuid not null,
  rol_receptor public.rol_responsable not null,
  clave_idempotencia uuid not null,
  anulado_en timestamptz,
  anulado_por uuid,
  motivo_anulacion text check (btrim(motivo_anulacion) <> '' and char_length(motivo_anulacion) <= 300),
  unique (espacio_id, id),
  constraint pagos_clave_unica unique (espacio_id, clave_idempotencia),
  foreign key (espacio_id, registro_id) references public.registros (espacio_id, id),
  foreign key (espacio_id, registrado_por) references public.responsables (espacio_id, id),
  foreign key (espacio_id, receptor_id) references public.responsables (espacio_id, id),
  foreign key (espacio_id, anulado_por) references public.responsables (espacio_id, id),
  constraint pago_no_futuro check (fecha <= registrado_en),
  constraint pago_anulacion_completa
    check (num_nonnulls(anulado_en, anulado_por, motivo_anulacion) in (0, 3))
);
create index pagos_registro_idx on public.pagos (registro_id);
create index pagos_espacio_fecha_idx on public.pagos (espacio_id, fecha desc);
create index pagos_receptor_idx on public.pagos (receptor_id);

create table public.entregas (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.espacios (id) on delete restrict,
  fecha timestamptz not null default now(),
  registrado_por uuid not null,
  clave_idempotencia uuid not null,
  anulado_en timestamptz,
  anulado_por uuid,
  motivo_anulacion text check (btrim(motivo_anulacion) <> '' and char_length(motivo_anulacion) <= 300),
  unique (espacio_id, id),
  constraint entregas_clave_unica unique (espacio_id, clave_idempotencia),
  foreign key (espacio_id, registrado_por) references public.responsables (espacio_id, id),
  foreign key (espacio_id, anulado_por) references public.responsables (espacio_id, id),
  constraint entrega_anulacion_completa
    check (num_nonnulls(anulado_en, anulado_por, motivo_anulacion) in (0, 3))
);
create index entregas_espacio_fecha_idx on public.entregas (espacio_id, fecha desc);

create table public.entrega_partidas (
  entrega_id uuid not null,
  pago_id uuid not null,
  espacio_id uuid not null,
  monto bigint not null check (monto > 0),
  primary key (entrega_id, pago_id),
  foreign key (espacio_id, entrega_id) references public.entregas (espacio_id, id),
  foreign key (espacio_id, pago_id) references public.pagos (espacio_id, id)
);
create index entrega_partidas_pago_idx on public.entrega_partidas (pago_id);
create index entrega_partidas_espacio_idx on public.entrega_partidas (espacio_id);

create table public.confirmaciones (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.espacios (id) on delete restrict,
  fecha timestamptz not null default now(),
  registrado_por uuid not null,
  clave_idempotencia uuid not null,
  unique (espacio_id, id),
  constraint confirmaciones_clave_unica unique (espacio_id, clave_idempotencia),
  foreign key (espacio_id, registrado_por) references public.responsables (espacio_id, id)
);
create index confirmaciones_espacio_fecha_idx on public.confirmaciones (espacio_id, fecha desc);

create table public.confirmacion_partidas (
  id uuid primary key default gen_random_uuid(),
  confirmacion_id uuid not null,
  entrega_id uuid,
  pago_id uuid not null,
  espacio_id uuid not null,
  monto bigint not null check (monto > 0),
  unique nulls not distinct (confirmacion_id, entrega_id, pago_id),
  foreign key (espacio_id, confirmacion_id) references public.confirmaciones (espacio_id, id),
  foreign key (espacio_id, pago_id) references public.pagos (espacio_id, id),
  -- Solo se confirma, dentro de una entrega, un pago que esa entrega contiene.
  foreign key (entrega_id, pago_id) references public.entrega_partidas (entrega_id, pago_id)
);
create index confirmacion_partidas_pago_idx on public.confirmacion_partidas (pago_id);
create index confirmacion_partidas_entrega_idx on public.confirmacion_partidas (entrega_id, pago_id);
create index confirmacion_partidas_espacio_idx on public.confirmacion_partidas (espacio_id);

-- Gastos e ingresos ajenos a los listados.
create table public.movimientos (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.espacios (id) on delete restrict,
  tipo public.tipo_movimiento not null,
  titulo text not null check (btrim(titulo) <> '' and char_length(titulo) <= 80),
  monto bigint not null check (monto between 1 and 99999999999),
  fecha timestamptz not null default now(),
  registrado_por uuid not null,
  clave_idempotencia uuid not null,
  anulado_en timestamptz,
  anulado_por uuid,
  motivo_anulacion text check (btrim(motivo_anulacion) <> '' and char_length(motivo_anulacion) <= 300),
  constraint movimientos_clave_unica unique (espacio_id, clave_idempotencia),
  foreign key (espacio_id, registrado_por) references public.responsables (espacio_id, id),
  foreign key (espacio_id, anulado_por) references public.responsables (espacio_id, id),
  constraint movimiento_anulacion_completa
    check (num_nonnulls(anulado_en, anulado_por, motivo_anulacion) in (0, 3))
);
create index movimientos_espacio_fecha_idx on public.movimientos (espacio_id, fecha desc);
