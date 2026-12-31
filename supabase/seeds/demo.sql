-- Datos ficticios para desarrollo. Los mismos del frontend simulado, con fechas relativas a hoy.
-- No crea cuentas ni contraseñas: regístrate con laura@example.com, andres@example.com o
-- paola@example.com y llama a vincular_mi_cuenta() para entrar como esa persona.
-- Solo para bases locales. No lo cargues en producción.

-- Hora de Colombia. Lo que caería en el futuro queda un poco antes de ahora.
create function pg_temp.fecha(p_hace integer, p_hora integer)
returns timestamptz
language sql
as $$
  select least(
    now() - make_interval(mins => 24 - p_hora),
    (date_trunc('day', now() at time zone 'America/Bogota')
      - make_interval(days => p_hace)
      + make_interval(hours => p_hora, mins => p_hora * 7 % 60)) at time zone 'America/Bogota'
  );
$$;

do $$
declare
  c_datos constant jsonb := $json$
  [
    {"nombre": "Pollos — Lista 2", "clase": "venta", "categoria": "Pollo", "precio": 9500, "unidad": "libra", "hace": 2, "personas": [
      {"n": "Carlos Pérez", "prod": [["Pollo entero", 52250, 88]], "pagos": [[52250, "Nequi", "laura", 0, 9]]},
      {"n": "Marta Lucía Cárdenas", "prod": [["Pollo entero", 64125, 108]], "pagos": [[30000, "Efectivo", "andres", 0, 10]]},
      {"n": "Yesid Castro", "prod": [["Pollo entero", 38000, 64]]},
      {"n": "Diana Marcela Ortiz", "prod": [["Pollo entero", 68875, 116], ["Menudencias", 8000, 24]], "pagos": [[40000, "Daviplata", "laura", 1, 15]]},
      {"n": "Jhon Jairo Mendoza", "prod": [["Pollo entero", 47500, 80]], "pagos": [[47500, "Efectivo", "andres", 1, 11]]},
      {"n": "Rosalba Quintero", "prod": [["Pollo entero", 80750, 136]]},
      {"n": "Kevin Salcedo", "prod": [["Pollo entero", 35625, 60]], "pagos": [[35625, "Efectivo", "paola", 0, 8]]},
      {"n": "Luz Marina Vega", "prod": [["Pollo entero", 57000, 96]], "pagos": [[20000, "Transferencia", "laura", 1, 17]]}
    ]},
    {"nombre": "Costilla y cerdo", "clase": "venta", "categoria": "Carnes", "unidad": "libra", "hace": 4, "personas": [
      {"n": "Carlos Pérez", "prod": [["Costilla de res", 48000, 64], ["Chorizo santarrosano", 22000, null, 10]], "pagos": [[70000, "Efectivo", "andres", 2, 16]]},
      {"n": "Sandra Milena Peña", "prod": [["Lomo de cerdo", 56000, 72], ["Tocineta", 18500, 16]], "pagos": [[25000, "Nequi", "laura", 2, 9]]},
      {"n": "Wilmer Barrios", "prod": [["Costilla de cerdo", 39000, 56]], "pagos": [[39000, "Efectivo", "andres", 3, 14]]},
      {"n": "Rosalba Quintero", "prod": [["Pernil de cerdo", 84000, 128]], "pagos": [[50000, "Efectivo", "paola", 2, 12]]}
    ]},
    {"nombre": "Huevos por canasta", "clase": "venta", "categoria": "Huevos", "precio": 18500, "unidad": "unidad", "hace": 6, "personas": [
      {"n": "Tienda Doña Nubia", "prod": [["Huevos AA x30", 111000, null, 6]], "pagos": [[111000, "Transferencia", "laura", 5, 10]]},
      {"n": "Marta Lucía Cárdenas", "prod": [["Huevos AA x30", 37000, null, 2]], "pagos": [[37000, "Efectivo", "paola", 4, 13]]},
      {"n": "Yesid Castro", "prod": [["Huevos AA x30", 18500, null, 1]], "pagos": [[18500, "Nequi", "laura", 5, 18]]},
      {"n": "Panadería La Espiga", "prod": [["Huevos AA x30", 185000, null, 10]], "pagos": [[100000, "Efectivo", "andres", 4, 9]]}
    ]},
    {"nombre": "Pollos — Lista 1", "clase": "venta", "categoria": "Pollo", "precio": 9500, "unidad": "libra", "hace": 12, "personas": [
      {"n": "Carlos Pérez", "prod": [["Pollo entero", 57000, 96]], "pagos": [[57000, "Efectivo", "laura", 11, 10]]},
      {"n": "Diana Marcela Ortiz", "prod": [["Pollo entero", 49875, 84]], "pagos": [[49875, "Nequi", "laura", 10, 12]]},
      {"n": "Wilmer Barrios", "prod": [["Pollo entero", 85500, 144]], "pagos": [[45000, "Efectivo", "andres", 10, 16], [40500, "Efectivo", "andres", 6, 11]]},
      {"n": "Sandra Milena Peña", "prod": [["Pollo entero", 42750, 72]], "pagos": [[42750, "Daviplata", "laura", 9, 9]]}
    ]},
    {"nombre": "Pedidos especiales", "clase": "venta", "unidad": "libra", "hace": 0, "personas": []},
    {"nombre": "Préstamos del equipo", "clase": "prestamo", "unidad": "libra", "hace": 20, "personas": [
      {"n": "Kevin Salcedo", "prod": [["Adelanto de quincena", 250000]], "pagos": [[100000, "Nequi", "laura", 5, 8]]},
      {"n": "Jhon Jairo Mendoza", "prod": [["Arreglo de la moto", 400000]], "pagos": [[150000, "Efectivo", "andres", 8, 17], [100000, "Efectivo", "andres", 1, 18]]},
      {"n": "Luz Marina Vega", "prod": [["Útiles escolares", 180000]], "pagos": [[180000, "Transferencia", "laura", 3, 10]]}
    ]},
    {"nombre": "Préstamos a clientes", "clase": "prestamo", "unidad": "libra", "hace": 15, "personas": [
      {"n": "Tienda Doña Nubia", "prod": [["Surtido de la tienda", 600000]], "pagos": [[200000, "Transferencia", "laura", 7, 11]]},
      {"n": "Yesid Castro", "prod": [["Recibo de la luz", 120000]]}
    ]}
  ]
  $json$;
  c_espacio constant uuid := 'e0000000-0000-4000-8000-000000000001';
  c_laura constant uuid := 'b0000000-0000-4000-8000-000000000001';
  v_ids jsonb := jsonb_build_object(
    'laura', c_laura,
    'andres', 'b0000000-0000-4000-8000-000000000002',
    'paola', 'b0000000-0000-4000-8000-000000000003'
  );
  v_listado jsonb;
  v_persona jsonb;
  v_pago jsonb;
  v_listado_id uuid;
  v_cliente_id uuid;
  v_registro_id uuid;
  v_fecha timestamptz;
  v_total bigint;
  v_pagado bigint;
  v_cobrador uuid;
  v_entrega uuid;
  v_confirmacion uuid;
begin
  insert into public.espacios (id, nombre) values (c_espacio, 'Mi negocio');
  insert into public.responsables (id, espacio_id, nombre, rol, correo) values
    (c_laura, c_espacio, 'Laura Gómez', 'Administrador', 'laura@example.com'),
    ((v_ids ->> 'andres')::uuid, c_espacio, 'Andrés Rojas', 'Cobrador', 'andres@example.com'),
    ((v_ids ->> 'paola')::uuid, c_espacio, 'Paola Herrera', 'Cobrador', 'paola@example.com');
  insert into public.categorias (espacio_id, nombre)
  select c_espacio, unnest(array['Pollo', 'Carnes', 'Huevos']);

  for v_listado in select * from jsonb_array_elements(c_datos) loop
    insert into public.listados
      (espacio_id, nombre, clase, precio, unidad, categoria_id, creado_en, creado_por)
    values (
      c_espacio, v_listado ->> 'nombre', (v_listado ->> 'clase')::public.clase_listado,
      (v_listado ->> 'precio')::bigint, (v_listado ->> 'unidad')::public.unidad_precio,
      (select id from public.categorias
        where espacio_id = c_espacio and nombre = v_listado ->> 'categoria'),
      pg_temp.fecha((v_listado ->> 'hace')::integer, 6), c_laura
    ) returning id, creado_en into v_listado_id, v_fecha;

    for v_persona in select * from jsonb_array_elements(v_listado -> 'personas') loop
      insert into public.clientes (espacio_id, nombre, creado_en, creado_por)
      values (c_espacio, v_persona ->> 'n', v_fecha, c_laura)
      on conflict (espacio_id, nombre_normalizado) do nothing;
      select id into strict v_cliente_id from public.clientes
      where espacio_id = c_espacio and nombre = v_persona ->> 'n';

      insert into public.registros (espacio_id, listado_id, cliente_id, creado_en, creado_por)
      values (c_espacio, v_listado_id, v_cliente_id, v_fecha, c_laura)
      returning id into v_registro_id;

      insert into public.productos
        (espacio_id, registro_id, posicion, concepto, monto, peso_oz, cantidad, creado_en, registrado_por)
      select c_espacio, v_registro_id, orden, p ->> 0, (p ->> 1)::bigint, (p ->> 2)::numeric,
        (p ->> 3)::numeric, v_fecha, c_laura
      from jsonb_array_elements(v_persona -> 'prod') with ordinality as t (p, orden);
      select sum(monto) into v_total from public.productos where registro_id = v_registro_id;

      v_pagado := 0;
      for v_pago in select * from jsonb_array_elements(coalesce(v_persona -> 'pagos', '[]')) loop
        insert into public.pagos (
          espacio_id, registro_id, tipo, monto, metodo_pago_id, fecha, registrado_en,
          registrado_por, receptor_id, rol_receptor, clave_idempotencia
        )
        select c_espacio, v_registro_id,
          case when (v_pago ->> 0)::bigint = v_total - v_pagado then 'completo' else 'abono' end::public.tipo_pago,
          (v_pago ->> 0)::bigint, (select id from public.metodos_pago where nombre = v_pago ->> 1),
          f.fecha, f.fecha, r.id, r.id, 'Cobrador', gen_random_uuid()
        from (select (v_ids ->> (v_pago ->> 2))::uuid as id) r,
          pg_temp.fecha((v_pago ->> 3)::integer, (v_pago ->> 4)::integer) as f (fecha);
        v_pagado := v_pagado + (v_pago ->> 0)::bigint;
      end loop;
    end loop;
  end loop;

  -- Lo cobrado hace tres días o más ya se confirmó. Lo de hace dos días está por confirmar.
  foreach v_cobrador in array array[(v_ids ->> 'andres')::uuid, (v_ids ->> 'paola')::uuid] loop
    insert into public.entregas (espacio_id, fecha, registrado_por, clave_idempotencia)
    values (c_espacio, pg_temp.fecha(3, 19), v_cobrador, gen_random_uuid())
    returning id into v_entrega;
    insert into public.entrega_partidas (entrega_id, pago_id, espacio_id, monto)
    select v_entrega, id, c_espacio, monto from public.pagos
    where receptor_id = v_cobrador and fecha <= pg_temp.fecha(3, 23);

    insert into public.confirmaciones (espacio_id, fecha, registrado_por, clave_idempotencia)
    values (c_espacio, pg_temp.fecha(3, 20), c_laura, gen_random_uuid())
    returning id into v_confirmacion;
    insert into public.confirmacion_partidas (confirmacion_id, entrega_id, pago_id, espacio_id, monto)
    select v_confirmacion, entrega_id, pago_id, espacio_id, monto
    from public.entrega_partidas where entrega_id = v_entrega;

    insert into public.entregas (espacio_id, fecha, registrado_por, clave_idempotencia)
    values (c_espacio, pg_temp.fecha(1, 19), v_cobrador, gen_random_uuid())
    returning id into v_entrega;
    insert into public.entrega_partidas (entrega_id, pago_id, espacio_id, monto)
    select v_entrega, id, c_espacio, monto from public.pagos
    where receptor_id = v_cobrador
      and fecha > pg_temp.fecha(3, 23) and fecha <= pg_temp.fecha(2, 23);
  end loop;

  insert into public.movimientos (espacio_id, tipo, titulo, monto, fecha, registrado_por, clave_idempotencia)
  select c_espacio, m.tipo::public.tipo_movimiento, m.titulo, m.monto,
    pg_temp.fecha(m.hace, m.hora), c_laura, gen_random_uuid()
  from (values
    ('gasto', 'Gasolina de los domicilios', 28000, 0, 7),
    ('gasto', 'Bolsas y empaques', 24500, 1, 9),
    ('ingreso', 'Venta de mostrador', 46000, 2, 17),
    ('gasto', 'Hielo para el transporte', 15000, 3, 7),
    ('ingreso', 'Venta de mostrador', 62000, 5, 16),
    ('gasto', 'Domiciliario', 45000, 6, 18),
    ('gasto', 'Compra de pollo al proveedor', 180000, 13, 6),
    ('ingreso', 'Domicilios de la semana', 85000, 17, 15)
  ) as m (tipo, titulo, monto, hace, hora);
end;
$$;
