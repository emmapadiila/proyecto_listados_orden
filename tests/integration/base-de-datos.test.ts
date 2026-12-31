import { describe, expect } from "vitest";
import { crearSemilla } from "@/mocks/semilla";
import { calcularEstadoDinero, resumir } from "@/utils/saldos";
import { precioPorPeso } from "@/utils/peso";
import { normalizar } from "@/utils/texto";
import {
  AJUSTAR,
  ANDRES,
  clave,
  CONFIRMAR,
  cuenta,
  ENTREGAR,
  ESPACIO,
  GUARDAR,
  LAURA,
  PAGAR,
  PAOLA,
  prepararBase,
  prueba,
  type Fila,
} from "./sesion";

prepararBase();

describe("datos de ejemplo", () => {
  prueba("dan los mismos saldos que el frontend", async (s) => {
    const espacio = crearSemilla();
    const dinero = calcularEstadoDinero(espacio);
    const filas = await s.sql<Fila & { nombre: string }>(
      `select l.nombre, s.total, s.pagado, s.debe, s.confirmado,
         s.sin_entregar as "sinEntregar", s.por_confirmar as "porConfirmar"
       from resumen_listados s join listados l on l.id = s.listado_id
       where l.espacio_id = $1`,
      [ESPACIO],
    );
    const enBase = Object.fromEntries(filas.map(({ nombre, ...resto }) => [nombre, resto]));
    const enFrontend = Object.fromEntries(
      espacio.listados.map(({ id, nombre }) => [
        nombre,
        resumir(
          espacio.registros.filter(({ listadoId }) => listadoId === id),
          dinero,
        ),
      ]),
    );
    expect(enBase).toEqual(enFrontend);
  });

  prueba("los nombres se comparan igual que en el frontend", async (s) => {
    for (const nombre of ["  Ñoño   PÉREZ ", "Lucía\tCárdenas", "Güiza D'Áng"]) {
      const { n } = await s.uno<{ n: string }>("select privado.normalizar($1) as n", [nombre]);
      expect(n).toBe(normalizar(nombre));
    }
  });
});

describe("personas y productos", () => {
  prueba("una persona tiene varios productos, con peso opcional, y varios listados", async (s) => {
    await s.como(cuenta(1));
    const { listado, registro } = await s.persona(50_000, "Ana Ríos");
    const mismo = await s.guardar(listado, " ana  RIOS ", [
      { concepto: "Pechuga", monto: 30_000, peso_oz: 88.5 },
    ]);
    const otro = await s.persona(10_000, "Ana Ríos");
    expect(mismo).toBe(registro);
    expect(otro.registro).not.toBe(registro);
    expect(await s.saldo(registro)).toMatchObject({ total: 80_000, debe: 80_000 });
    expect(await s.saldo(otro.registro)).toMatchObject({ total: 10_000 });
    expect(
      await s.sql("select id from clientes where nombre_normalizado = 'ana rios'"),
    ).toHaveLength(1);
    const pesos = await s.sql(
      "select peso_libras, peso_onzas from productos where registro_id = $1 order by posicion",
      [registro],
    );
    expect(pesos).toEqual([
      { peso_libras: null, peso_onzas: null },
      { peso_libras: 5, peso_onzas: "8.500000" },
    ]);
  });

  prueba("editar reemplaza los productos y guarda el antes y el después", async (s) => {
    await s.como(cuenta(1));
    const { listado, registro } = await s.persona(50_000);
    const { id } = await s.uno<{ id: string }>("select id from productos where registro_id = $1", [
      registro,
    ]);
    await s.guardar(
      listado,
      "Persona de prueba",
      [
        { concepto: "Huevos", monto: 20_000 },
        { id, concepto: "Pollo", monto: 45_000 },
      ],
      registro,
    );
    expect(
      await s.sql(
        "select id = $2 as mismo, monto from productos where registro_id = $1 order by posicion",
        [registro, id],
      ),
    ).toEqual([
      { mismo: false, monto: 20_000 },
      { mismo: true, monto: 45_000 },
    ]);
    expect(
      await s.uno(
        "select autor_id, antes -> 'total' as antes, despues -> 'total' as despues from registro_cambios where registro_id = $1",
        [registro],
      ),
    ).toEqual({ autor_id: LAURA, antes: 50_000, despues: 65_000 });
  });

  prueba("el total no puede quedar por debajo de lo pagado", async (s) => {
    await s.como(cuenta(1));
    const { listado, registro } = await s.persona(50_000);
    await s.pagar(registro, 40_000, LAURA);
    await s.rechaza(/no puede superar el total/, GUARDAR, [
      listado,
      "X",
      JSON.stringify([{ concepto: "Pollo", monto: 39_999 }]),
      clave(),
      registro,
    ]);
    await s.comoDueno();
    await s.sql("update productos set monto = 39999 where registro_id = $1", [registro]);
    await s.rechaza(/no puede superar el total/, "set constraints all immediate");
  });

  prueba("rechaza montos con decimales, cero o vacíos", async (s) => {
    await s.como(cuenta(1));
    const { listado } = await s.persona();
    for (const monto of [0, -5, 10.5, null, 100_000_000_000]) {
      await s.rechaza(/./, GUARDAR, [
        listado,
        "Otra",
        JSON.stringify([{ concepto: "Pollo", monto }]),
        clave(),
        null,
      ]);
    }
  });
});

describe("pagos", () => {
  prueba("varios abonos hasta completar, sin pasar del saldo", async (s) => {
    await s.como(cuenta(1));
    const { registro } = await s.persona();
    await s.pagar(registro, 30_000, LAURA);
    expect(await s.saldo(registro)).toMatchObject({ debe: 70_000, estado_pago: "parcial" });
    await s.rechaza(/no superar el saldo/, PAGAR, [registro, 70_001, "Nequi", LAURA, clave()]);
    await s.pagar(registro, 30_000, LAURA);
    const ultimo = await s.pagar(registro, null, ANDRES);
    expect(await s.saldo(registro)).toMatchObject({ debe: 0, estado_pago: "pagado" });
    expect(
      await s.uno(
        `select tipo, monto, registrado_por, receptor_id, rol_receptor,
           fecha = now() and registrado_en = now() as ahora from pagos where id = $1`,
        [ultimo],
      ),
    ).toEqual({
      tipo: "completo",
      monto: 40_000,
      registrado_por: LAURA,
      receptor_id: ANDRES,
      rol_receptor: "Cobrador",
      ahora: true,
    });
    await s.rechaza(/no superar el saldo/, PAGAR, [registro, null, "Efectivo", LAURA, clave()]);
  });

  prueba("pagar todo solo cobra el saldo que la persona vio", async (s) => {
    await s.como(cuenta(1));
    const { registro } = await s.persona();
    const TODO = "select registrar_pago($1, null, 'Efectivo', $2, $3, null, $4) as id";
    // Ana ve $100.000. Antes de que confirme, alguien registra un abono.
    await s.pagar(registro, 20_000, LAURA);
    const mensaje = /El saldo cambió: ahora debe \$80\.000\. Revísalo y confirma de nuevo\./;
    await s.rechaza(mensaje, TODO, [registro, LAURA, clave(), 100_000]);
    expect(await s.saldo(registro)).toMatchObject({ pagado: 20_000, debe: 80_000 });
    const unica = clave();
    const { id } = await s.uno<{ id: string }>(TODO, [registro, LAURA, unica, 80_000]);
    expect(await s.saldo(registro)).toMatchObject({ debe: 0, estado_pago: "pagado" });
    // Un reintento del mismo cobro devuelve el pago, aunque el saldo ya sea otro.
    expect(await s.uno(TODO, [registro, LAURA, unica, 80_000])).toEqual({ id });
  });

  prueba("la misma clave no cobra dos veces ni sirve para otro pago", async (s) => {
    await s.como(cuenta(1));
    const { registro } = await s.persona();
    const repetida = clave();
    const pago = await s.pagar(registro, 30_000, LAURA, repetida);
    expect(await s.pagar(registro, 30_000, LAURA, repetida)).toBe(pago);
    expect(await s.saldo(registro)).toMatchObject({ pagado: 30_000 });
    await s.rechaza(/ya se usó/, PAGAR, [registro, 31_000, "Efectivo", LAURA, repetida]);
    await s.rechaza(/ya se usó/, PAGAR, [registro, null, "Efectivo", LAURA, repetida]);
    await s.rechaza(/Falta la clave/, PAGAR, [registro, 1_000, "Efectivo", LAURA, null]);
  });

  prueba("las reglas se cumplen aunque se escriba directo en las tablas", async (s) => {
    await s.como(cuenta(1));
    const { registro } = await s.persona();
    const pago = await s.pagar(registro, 30_000, LAURA);
    await s.comoDueno();
    const insertar = `insert into pagos (espacio_id, registro_id, tipo, monto, metodo_pago_id,
        registrado_por, receptor_id, rol_receptor, clave_idempotencia)
      select espacio_id, registro_id, $1, $2, metodo_pago_id, registrado_por, receptor_id,
        rol_receptor, gen_random_uuid() from pagos where id = $3`;
    await s.rechaza(/no puede superar/, insertar, ["abono", 70_001, pago]);
    await s.rechaza(/cubrir todo el saldo/, insertar, ["completo", 1_000, pago]);
    await s.rechaza(/se anulan/, "update pagos set monto = 1 where id = $1", [pago]);
    await s.rechaza(/se anulan/, "delete from pagos where id = $1", [pago]);
    await s.rechaza(/no se modifican|cannot truncate/, "truncate pagos cascade");
  });

  prueba("ni escribiendo directo se entrega o confirma más de lo que hay", async (s) => {
    await s.como(cuenta(1));
    const { registro } = await s.persona();
    const pago = await s.pagar(registro, 30_000, ANDRES);
    const { id: entrega } = await s.uno<{ id: string }>(ENTREGAR, [[registro], clave(), 10_000]);
    const { id: recibo } = await s.uno<{ id: string }>(CONFIRMAR, [[registro], clave(), 4_000]);
    await s.comoDueno();
    // Quedan 20.000 sin entregar y 6.000 por confirmar.
    const entregar = `with nueva as (
        insert into entregas (espacio_id, registrado_por, clave_idempotencia)
        select espacio_id, registrado_por, gen_random_uuid() from entregas where id = $3
        returning id, espacio_id)
      insert into entrega_partidas (entrega_id, pago_id, espacio_id, monto)
      select id, $1, espacio_id, $2 from nueva`;
    await s.rechaza(/supera lo que queda/, entregar, [pago, 20_001, entrega]);
    await s.sql(entregar, [pago, 20_000, entrega]);
    const confirmar = `with nueva as (
        insert into confirmaciones (espacio_id, registrado_por, clave_idempotencia)
        select espacio_id, registrado_por, gen_random_uuid() from confirmaciones where id = $1
        returning id, espacio_id)
      insert into confirmacion_partidas
        (confirmacion_id, entrega_id, pago_id, espacio_id, monto)
      select id, $2, $3, espacio_id, $4 from nueva`;
    await s.rechaza(/supera lo que queda/, confirmar, [recibo, entrega, pago, 6_001]);
    await s.sql(confirmar, [recibo, entrega, pago, 6_000]);
    expect(await s.dinero(pago)).toMatchObject({ confirmado: 10_000, por_confirmar: 20_000 });
  });
});

describe("entregas y confirmaciones", () => {
  prueba("una entrega agrupa varios cobros y se puede confirmar por partes", async (s) => {
    await s.como(cuenta(2));
    const a = await s.persona(100_000, "Uno");
    const b = await s.persona(50_000, "Dos");
    const pagoA = await s.pagar(a.registro, 60_000, ANDRES);
    const pagoB = await s.pagar(b.registro, null, ANDRES);
    const registros = [a.registro, b.registro];
    expect(await s.saldo(b.registro)).toMatchObject({ estado_pago: "pagado" });
    expect(await s.dinero(pagoB)).toMatchObject({ estado_entrega: "sin_entregar" });

    await s.rechaza(/no puede superar lo que queda/, ENTREGAR, [registros, clave(), 110_001]);
    const unaClave = clave();
    const { id: entrega } = await s.uno(ENTREGAR, [registros, unaClave, 80_000]);
    expect(await s.uno(ENTREGAR, [registros, unaClave, 80_000])).toEqual({ id: entrega });
    await s.rechaza(/ya se usó/, ENTREGAR, [registros, unaClave, 70_000]);
    await s.uno(ENTREGAR, [registros, clave(), null]);
    await s.rechaza(/no puede superar lo que queda/, ENTREGAR, [registros, clave(), null]);
    await s.rechaza(/Solo un administrador/, CONFIRMAR, [registros, clave(), 1]);

    await s.como(cuenta(1));
    await s.uno(CONFIRMAR, [registros, clave(), 70_000]);
    const estado = () =>
      s.uno("select total, confirmado, estado from estado_entregas where entrega_id = $1", [
        entrega,
      ]);
    expect(await estado()).toEqual({ total: 80_000, confirmado: 70_000, estado: "parcial" });
    await s.uno(CONFIRMAR, [registros, clave(), null]);
    expect(await estado()).toMatchObject({ estado: "confirmada" });
    for (const pago of [pagoA, pagoB]) {
      expect(await s.dinero(pago)).toMatchObject({
        por_confirmar: 0,
        sin_entregar: 0,
        estado_entrega: "confirmado",
      });
    }
    await s.rechaza(/no puede superar lo que queda/, CONFIRMAR, [registros, clave(), null]);
  });

  prueba("entregar no cambia los ingresos ni el saldo del cliente", async (s) => {
    const flujo = "select coalesce(sum(monto), 0) as total, count(*) as filas from flujo_caja";
    await s.como(cuenta(1));
    const { registro } = await s.persona();
    await s.pagar(registro, 60_000, ANDRES);
    const antes = await s.uno(flujo);
    await s.uno(ENTREGAR, [[registro], clave(), null]);
    await s.uno(CONFIRMAR, [[registro], clave(), null]);
    expect(await s.uno(flujo)).toEqual(antes);
    expect(await s.saldo(registro)).toMatchObject({ debe: 40_000 });
  });

  prueba("el dinero que recibe un administrador queda confirmado y no se entrega", async (s) => {
    await s.como(cuenta(1));
    const { registro } = await s.persona();
    const pago = await s.pagar(registro, 60_000, LAURA);
    expect(await s.dinero(pago)).toMatchObject({ confirmado: 60_000, sin_entregar: 0 });
    await s.rechaza(/no puede superar lo que queda/, ENTREGAR, [[registro], clave(), null]);
  });

  prueba("ascender a un cobrador no altera lo que ya debía entregar", async (s) => {
    await s.como(cuenta(1));
    const { registro } = await s.persona();
    const pago = await s.pagar(registro, 60_000, ANDRES);
    await s.sql("update responsables set rol = 'Administrador' where id = $1", [ANDRES]);
    expect(await s.dinero(pago)).toMatchObject({ sin_entregar: 60_000, confirmado: 0 });
  });
});

describe("préstamos", () => {
  prueba("se separan de las ventas y no cuentan como ingresos", async (s) => {
    await s.como(cuenta(1));
    const { listado, registro } = await s.persona(200_000, "Prestado", "prestamo");
    const pago = await s.pagar(registro, 50_000, LAURA);
    expect(await s.saldo(registro)).toMatchObject({ clase: "prestamo", debe: 150_000 });
    expect(await s.sql("select id from flujo_caja where id = $1", [pago])).toHaveLength(0);
    await s.rechaza(/permission denied/, "update listados set clase = 'venta' where id = $1", [
      listado,
    ]);
  });
});

describe("anulaciones y auditoría", () => {
  prueba("anular exige administrador y motivo, conserva el pago y devuelve el saldo", async (s) => {
    const ANULAR = "select anular_pago($1, $2)";
    await s.como(cuenta(2));
    const { registro } = await s.persona();
    const pago = await s.pagar(registro, 60_000, ANDRES);
    await s.rechaza(/Solo un administrador/, ANULAR, [pago, "Error"]);
    await s.como(cuenta(1));
    await s.rechaza(/anulacion/, ANULAR, [pago, "  "]);
    await s.rechaza(/anulacion/, ANULAR, [pago, null]);
    await s.sql(ANULAR, [pago, "Monto equivocado"]);
    expect(await s.saldo(registro)).toMatchObject({ debe: 100_000, estado_pago: "pendiente" });
    expect(
      await s.uno("select anulado_por, motivo_anulacion from pagos where id = $1", [pago]),
    ).toEqual({
      anulado_por: LAURA,
      motivo_anulacion: "Monto equivocado",
    });
    await s.rechaza(/se anulan/, ANULAR, [pago, "Otra vez"]);
  });

  prueba("lo entregado o confirmado no se anula", async (s) => {
    await s.como(cuenta(1));
    const { registro } = await s.persona();
    const pago = await s.pagar(registro, 60_000, ANDRES);
    const { id: entrega } = await s.uno(ENTREGAR, [[registro], clave(), null]);
    await s.rechaza(/ya se entregó/, "select anular_pago($1, 'x')", [pago]);
    await s.sql("select anular_entrega($1, 'No era ese día')", [entrega]);
    expect(await s.dinero(pago)).toMatchObject({ sin_entregar: 60_000 });
    const { id: nueva } = await s.uno(ENTREGAR, [[registro], clave(), null]);
    await s.uno(CONFIRMAR, [[registro], clave(), 10_000]);
    await s.rechaza(/ya se confirmó/, "select anular_entrega($1, 'x')", [nueva]);
    await s.rechaza(/ya se entregó/, "select anular_pago($1, 'x')", [pago]);
  });

  prueba("la auditoría guarda quién hizo qué, y nadie la altera", async (s) => {
    await s.como(cuenta(2));
    const { registro } = await s.persona();
    const pago = await s.pagar(registro, 60_000, ANDRES);
    expect(await s.sql("select id from auditoria")).toHaveLength(0);
    await s.como(cuenta(1));
    expect(
      await s.sql(
        "select tabla, accion, responsable_id, usuario_id from auditoria where fila_id = $1",
        [pago],
      ),
    ).toEqual([
      { tabla: "pagos", accion: "INSERT", responsable_id: ANDRES, usuario_id: cuenta(2) },
    ]);
    await s.comoDueno();
    await s.rechaza(/no se modifican/, "delete from auditoria");
    await s.rechaza(/no se modifican/, "update auditoria set accion = 'DELETE'");
  });
});

describe("acceso", () => {
  const relaciones = `select c.relname as nombre, c.relkind as clase, c.relrowsecurity as rls,
      coalesce(array_to_string(c.reloptions, ','), '') as opciones
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v')`;
  type Relacion = { nombre: string; clase: string; rls: boolean; opciones: string };

  prueba("todas las tablas tienen RLS y las vistas lo respetan", async (s) => {
    const filas = await s.sql<Relacion>(relaciones);
    expect(filas).toHaveLength(27);
    for (const { nombre, clase, rls, opciones } of filas) {
      expect(clase === "r" ? rls : opciones.includes("security_invoker=true"), nombre).toBe(true);
    }
  });

  prueba("sin sesión no se lee ni se ejecuta nada", async (s) => {
    const filas = await s.sql<Relacion>(relaciones);
    const funciones = await s.sql<{ abiertas: string }>(
      `select proname as abiertas from pg_proc
       where pronamespace in ('public'::regnamespace, 'privado'::regnamespace)
         and has_function_privilege('anon', oid, 'execute')`,
    );
    expect(funciones).toEqual([]);
    await s.como(null);
    for (const { nombre } of filas) {
      await s.rechaza(/permission denied/, `select * from public.${nombre}`);
    }
  });

  prueba("otro negocio no ve ni toca estos datos", async (s) => {
    await s.como(cuenta(1));
    const { listado, registro } = await s.persona();
    const pago = await s.pagar(registro, 10_000, ANDRES);
    const relacionesPropias = (await s.sql<Relacion>(relaciones)).filter(
      ({ nombre }) => nombre !== "metodos_pago",
    );

    await s.como(cuenta(4));
    for (const { nombre } of relacionesPropias) {
      expect(await s.sql(`select * from public.${nombre}`), nombre).toHaveLength(0);
    }
    const { id: ajeno } = await s.uno<{ id: string }>(
      "select crear_espacio('Ajeno', 'Ajena', gen_random_uuid()) as id",
    );
    const { id: yo } = await s.uno<{ id: string }>("select id from responsables");
    const { id: otroListado } = await s.uno<{ id: string }>(
      "select crear_listado($1, 'Mío', 'venta', gen_random_uuid()) as id",
      [ajeno],
    );
    expect(await s.sql("select id from listados")).toEqual([{ id: otroListado }]);

    const sinAcceso = /no tienes acceso/;
    await s.rechaza(sinAcceso, PAGAR, [registro, 1_000, "Efectivo", yo, clave()]);
    await s.rechaza(sinAcceso, ENTREGAR, [[registro], clave(), null]);
    await s.rechaza(sinAcceso, CONFIRMAR, [[registro], clave(), null]);
    await s.rechaza(sinAcceso, "select anular_pago($1, 'x')", [pago]);
    await s.rechaza(sinAcceso, PAGAR, [clave(), 1_000, "Efectivo", yo, clave()]);
    const productos = JSON.stringify([{ concepto: "Pollo", monto: 1_000 }]);
    await s.rechaza(sinAcceso, GUARDAR, [listado, "X", productos, clave(), null]);
    await s.rechaza(/ya no está disponible/, GUARDAR, [
      otroListado,
      "X",
      productos,
      clave(),
      registro,
    ]);
    const propio = await s.guardar(otroListado, "Mía", [{ concepto: "Pollo", monto: 1_000 }]);
    await s.rechaza(/quién recibió/, PAGAR, [propio, 500, "Efectivo", ANDRES, clave()]);
    await s.rechaza(sinAcceso, "select crear_listado($1, 'X', 'venta', gen_random_uuid())", [
      ESPACIO,
    ]);
    await s.rechaza(
      sinAcceso,
      "select crear_responsable($1, 'X', 'Administrador', null, gen_random_uuid())",
      [ESPACIO],
    );
    await s.rechaza(sinAcceso, "select archivar_listado($1, true)", [listado]);
    await s.rechaza(sinAcceso, "select fijar_devolucion($1, '2030-01-01')", [registro]);
    await s.rechaza(sinAcceso, AJUSTAR, [pago, "pago", -1, "x", clave()]);
    await s.rechaza(sinAcceso, "select importar_personas($1, '[]', $2, $3)", [
      listado,
      yo,
      clave(),
    ]);
    await s.rechaza(sinAcceso, "select duplicar_listado($1, 'X', true, $2)", [listado, clave()]);
    await s.rechaza(sinAcceso, "select guardar_metodo($1, 'X')", [ESPACIO]);
    await s.rechaza(sinAcceso, "select configurar_espacio($1, '{}')", [ESPACIO]);
    // Las consultas solo devuelven lo que la persona puede leer.
    for (const [funcion, extra] of [
      ["buscar_pagos", ""],
      ["buscar_clientes", ""],
      ["buscar_movimientos", ""],
      ["historial_traslados", ""],
      ["datos_registros", `, '${registro}'`],
    ]) {
      const { datos } = await s.uno<{ datos: { total?: number } | null }>(
        `select ${funcion}($1${extra}) as datos`,
        [ESPACIO],
      );
      expect(datos?.total ?? 0, funcion).toBe(0);
    }
    const { negocio } = await s.uno<{ negocio: unknown }>("select datos_negocio($1) as negocio", [
      ESPACIO,
    ]);
    expect(negocio).toBeNull();
    const { caja } = await s.uno<{ caja: object }>(
      "select resumen_caja($1, '2000-01-01') as caja",
      [ESPACIO],
    );
    expect(caja).toEqual({ ingresos: 0, gastos: 0, dias: [] });
    expect(await s.sql("select * from dinero_disponible($1)", [ESPACIO])).toEqual([]);
  });

  prueba("un cobrador solo registra lo suyo y no cambia roles", async (s) => {
    await s.como(cuenta(2));
    const { registro } = await s.persona();
    for (const receptor of [LAURA, PAOLA]) {
      await s.rechaza(/dinero que recibiste tú/, PAGAR, [
        registro,
        1_000,
        "Efectivo",
        receptor,
        clave(),
      ]);
    }
    expect(
      await s.sql("update responsables set rol = 'Administrador' where id = $1 returning id", [
        ANDRES,
      ]),
    ).toEqual([]);
    await s.como(cuenta(1));
    await s.pagar(registro, 20_000, PAOLA);
    await s.como(cuenta(2));
    await s.rechaza(/no puede superar lo que queda/, ENTREGAR, [[registro], clave(), null]);
  });

  prueba("ni un administrador escribe directo en las tablas de dinero", async (s) => {
    await s.como(cuenta(1));
    for (const tabla of [
      "pagos",
      "entregas",
      "entrega_partidas",
      "confirmaciones",
      "confirmacion_partidas",
      "ajustes",
      "registros",
      "productos",
      "clientes",
      "auditoria",
    ]) {
      await s.rechaza(/permission denied/, `insert into ${tabla} default values`);
      await s.rechaza(/permission denied/, `delete from ${tabla}`);
      await s.rechaza(/permission denied/, `update ${tabla} set espacio_id = espacio_id`);
    }
    await s.rechaza(/permission denied/, "delete from movimientos");
    await s.rechaza(
      /permission denied/,
      "insert into listados (espacio_id, nombre, clase, creado_por) values ($1, 'X', 'venta', $2)",
      [ESPACIO, ANDRES],
    );
  });

  prueba(
    "gastos e ingresos, categorías y responsables se escriben con permisos justos",
    async (s) => {
      await s.como(cuenta(2));
      const { id } = await s.uno<{ id: string }>(
        "select registrar_movimiento($1, 'gasto', 'Hielo', 5000, gen_random_uuid()) as id",
        [ESPACIO],
      );
      const gasto = await s.uno("select id, registrado_por from movimientos where id = $1", [id]);
      expect(gasto.registrado_por).toBe(ANDRES);
      await s.sql("insert into categorias (espacio_id, nombre) values ($1, 'Quesos')", [ESPACIO]);
      await s.rechaza(
        /unique|duplicate/,
        "insert into categorias (espacio_id, nombre) values ($1, ' QUESOS ')",
        [ESPACIO],
      );
      expect(await s.sql("delete from categorias returning id")).toHaveLength(0);
      await s.como(cuenta(1));
      await s.sql("select anular_movimiento($1, 'Repetido')", [gasto.id]);
      expect(await s.sql("select id from flujo_caja where id = $1", [gasto.id])).toHaveLength(0);
      expect(
        await s.sql("delete from categorias where nombre = 'Pollo' returning id"),
      ).toHaveLength(1);
      expect(await s.sql("select id from listados where nombre like 'Pollos%'")).toHaveLength(2);
      await s.sql(
        "select crear_responsable($1, 'Nueva', 'Cobrador', ' Nueva@Example.com ', gen_random_uuid())",
        [ESPACIO],
      );
      await s.rechaza(
        /al menos un administrador/,
        "update responsables set activo = false where id = $1",
        [LAURA],
      );
    },
  );

  prueba("una cuenta se une al negocio solo con su correo confirmado", async (s) => {
    await s.como(cuenta(3));
    await s.rechaza(/Confirma tu correo/, "select vincular_mi_cuenta()");
    await s.comoDueno();
    await s.sql("update auth.users set email_confirmed_at = now() where id = $1", [cuenta(3)]);
    await s.como(cuenta(3));
    expect(await s.uno("select vincular_mi_cuenta() as n")).toEqual({ n: 1 });
    expect(await s.uno("select vincular_mi_cuenta() as n")).toEqual({ n: 0 });
    expect(await s.sql("select id from espacios")).toEqual([{ id: ESPACIO }]);
    await s.como(cuenta(1));
    await s.sql("update responsables set activo = false where id = $1", [PAOLA]);
    await s.como(cuenta(3));
    expect(await s.sql("select id from espacios")).toEqual([]);
  });
});

describe("solicitudes repetidas", () => {
  prueba("la misma clave devuelve el mismo resultado y no duplica", async (s) => {
    await s.como(cuenta(1));
    const listado = await s.listado();
    const productos = JSON.stringify([{ concepto: "Pollo", monto: 10_000 }]);
    const casos: [string, unknown[]][] = [
      ["select crear_espacio($1, 'Yo', $2) as id", ["Nuevo"]],
      ["select crear_listado($1, 'Doble', 'venta', $2) as id", [ESPACIO]],
      ["select crear_responsable($1, 'Doble', 'Cobrador', null, $2) as id", [ESPACIO]],
      ["select registrar_movimiento($1, 'gasto', 'Doble', 500, $2) as id", [ESPACIO]],
      ["select guardar_persona($1, 'Doble', $2, $3) as id", [listado, productos]],
      [
        "select importar_personas($1, $2, $3, $4) as id",
        [listado, JSON.stringify([{ nombre: "Imp", total: 9_000, pagado: 4_000 }]), LAURA],
      ],
    ];
    for (const [texto, valores] of casos) {
      const unaClave = clave();
      const primera = await s.uno(texto, [...valores, unaClave]);
      expect(await s.uno(texto, [...valores, unaClave]), texto).toEqual(primera);
      await s.rechaza(/ya se usó/, "select crear_listado($1, 'Otro', 'venta', $2)", [
        ESPACIO,
        unaClave,
      ]);
      await s.rechaza(/Falta la clave/, texto, [...valores, null]);
    }
    expect(
      await s.uno(
        "select count(*) as n, sum(total) as total from saldos_registros where listado_id = $1",
        [listado],
      ),
    ).toMatchObject({ n: 2, total: expect.toSatisfy((t: unknown) => Number(t) === 19_000) });
  });
});

describe("precios", () => {
  prueba("sin monto se calcula con el precio del listado, igual que en el frontend", async (s) => {
    await s.como(cuenta(1));
    const porLibra = await s.listado("venta", 9_500);
    for (const [indice, peso] of [88, 108, 7.25, 0.5].entries()) {
      const registro = await s.guardar(porLibra, `P${indice}`, [
        { concepto: "Pollo", peso_oz: peso },
      ]);
      expect(await s.saldo(registro)).toMatchObject({ total: precioPorPeso(9_500, peso) });
    }
    const porUnidad = await s.listado("venta", 18_500, "unidad");
    const huevos = await s.guardar(porUnidad, "Ana", [
      { concepto: "Huevos", cantidad: 3 },
      { concepto: "Rebaja", cantidad: 1, monto: 15_000 },
    ]);
    expect(await s.saldo(huevos)).toMatchObject({ total: 70_500 });
    await s.rechaza(/valor de los productos/, GUARDAR, [
      porLibra,
      "Sin peso",
      JSON.stringify([{ concepto: "Pollo" }]),
      clave(),
      null,
    ]);
  });
});

describe("archivar listados", () => {
  prueba("conserva todo, bloquea cambios y se puede restaurar", async (s) => {
    const ARCHIVAR = "select archivar_listado($1, $2)";
    await s.como(cuenta(1));
    const { listado, registro } = await s.persona();
    const pago = await s.pagar(registro, 60_000, ANDRES);
    const antes = await s.saldo(registro);
    await s.sql(ARCHIVAR, [listado, true]);
    await s.sql(ARCHIVAR, [listado, true]);
    expect(await s.saldo(registro)).toEqual(antes);
    expect(await s.uno("select archivado_por from listados where id = $1", [listado])).toEqual({
      archivado_por: LAURA,
    });
    const productos = JSON.stringify([{ concepto: "Pollo", monto: 100_000 }]);
    await s.rechaza(/está archivado/, GUARDAR, [listado, "Nueva", productos, clave(), null]);
    await s.rechaza(/está archivado/, GUARDAR, [
      listado,
      "Persona de prueba",
      productos,
      clave(),
      registro,
    ]);
    await s.rechaza(/está archivado/, PAGAR, [registro, 1_000, "Efectivo", LAURA, clave()]);
    await s.uno(ENTREGAR, [[registro], clave(), null]);
    await s.uno(CONFIRMAR, [[registro], clave(), null]);
    expect(await s.dinero(pago)).toMatchObject({ confirmado: 60_000 });
    await s.como(cuenta(2));
    await s.rechaza(/Solo un administrador/, ARCHIVAR, [listado, false]);
    await s.rechaza(/permission denied/, "update listados set archivado_en = null where id = $1", [
      listado,
    ]);
    await s.como(cuenta(1));
    await s.sql(ARCHIVAR, [listado, false]);
    await s.pagar(registro, 40_000, LAURA);
    expect(await s.saldo(registro)).toMatchObject({ debe: 0 });
  });
});

describe("fecha de devolución", () => {
  prueba("es opcional, solo en préstamos, y marca los vencidos", async (s) => {
    const FIJAR = "select fijar_devolucion($1, $2)";
    await s.como(cuenta(1));
    const { listado, registro } = await s.persona(50_000, "Prestado", "prestamo");
    expect(await s.saldo(registro)).toMatchObject({ vencido: false });
    await s.sql(FIJAR, [registro, "2020-01-31"]);
    expect(await s.saldo(registro)).toMatchObject({ vencido: true });
    await s.guardar(listado, "Prestado", [{ concepto: "Préstamo", monto: 50_000 }], registro);
    expect(await s.saldo(registro)).toMatchObject({ vencido: true });
    await s.pagar(registro, null, LAURA);
    expect(await s.saldo(registro)).toMatchObject({ vencido: false });
    await s.sql(FIJAR, [registro, null]);
    const venta = await s.persona(50_000, "Compra");
    await s.rechaza(/Solo los préstamos/, FIJAR, [venta.registro, "2030-01-31"]);
  });
});

describe("ajustes de dinero confirmado", () => {
  prueba("corrigen el monto sin tocar el pago original", async (s) => {
    const flujo = async () =>
      Number(
        (
          await s.uno<{ t: unknown }>(
            "select sum(case tipo when 'gasto' then -monto else monto end) as t from flujo_caja",
          )
        ).t,
      );
    await s.como(cuenta(1));
    const { registro } = await s.persona();
    const pago = await s.pagar(registro, null, LAURA);
    const caja = await flujo();
    await s.rechaza(/corrígelo con un ajuste/, "select anular_pago($1, 'x')", [pago]);
    await s.rechaza(/no puede superar el total/, AJUSTAR, [pago, "pago", 1, "De más", clave()]);
    await s.rechaza(/supera el dinero/, AJUSTAR, [pago, "pago", -100_001, "De más", clave()]);
    await s.rechaza(/solo se ajusta su monto/, AJUSTAR, [pago, "recepcion", -1, "x", clave()]);
    await s.rechaza(/motivo/, AJUSTAR, [pago, "pago", -1, " ", clave()]);

    const unaClave = clave();
    const datos = [pago, "pago", -20_000, "Se anotó de más", unaClave];
    const ajuste = await s.uno<{ id: string }>(AJUSTAR, datos);
    expect(await s.uno(AJUSTAR, datos)).toEqual(ajuste);
    expect(await s.saldo(registro)).toMatchObject({
      pagado: 80_000,
      debe: 20_000,
      estado_pago: "parcial",
    });
    expect(await s.dinero(pago)).toMatchObject({
      monto: 80_000,
      confirmado: 80_000,
      estado_entrega: "confirmado",
    });
    expect(await flujo()).toBe(caja - 20_000);
    expect(
      await s.uno("select monto, monto_neto from historial_pagos where pago_id = $1", [pago]),
    ).toEqual({
      monto: 100_000,
      monto_neto: 80_000,
    });
    expect(
      await s.uno("select tabla, accion, responsable_id from auditoria where fila_id = $1", [
        ajuste.id,
      ]),
    ).toEqual({ tabla: "ajustes", accion: "INSERT", responsable_id: LAURA });
    await s.uno(AJUSTAR, [pago, "pago", 5_000, "Eran 15.000", clave()]);
    expect(await s.saldo(registro)).toMatchObject({ pagado: 85_000 });
    await s.comoDueno();
    await s.rechaza(/no se modifican/, "delete from ajustes where id = $1", [ajuste.id]);
  });

  prueba("devuelven al cobrador lo que se confirmó sin recibirse", async (s) => {
    await s.como(cuenta(1));
    const { registro } = await s.persona();
    const pago = await s.pagar(registro, 60_000, ANDRES);
    await s.rechaza(/aún no se ha confirmado/, AJUSTAR, [pago, "pago", -1, "x", clave()]);
    await s.uno(ENTREGAR, [[registro], clave(), null]);
    await s.uno(CONFIRMAR, [[registro], clave(), null]);
    await s.rechaza(/solo_resta|violates/, AJUSTAR, [pago, "recepcion", 1, "x", clave()]);
    await s.uno(AJUSTAR, [pago, "recepcion", -25_000, "Faltaban billetes", clave()]);
    expect(await s.dinero(pago)).toMatchObject({
      confirmado: 35_000,
      sin_entregar: 25_000,
      por_confirmar: 0,
    });
    expect(await s.saldo(registro)).toMatchObject({ pagado: 60_000 });
    await s.uno(AJUSTAR, [pago, "sin_entregar", -5_000, "No los recibió", clave()]);
    expect(await s.saldo(registro)).toMatchObject({ pagado: 55_000 });
    await s.rechaza(/supera el dinero/, AJUSTAR, [pago, "sin_entregar", -20_001, "x", clave()]);
    await s.uno(ENTREGAR, [[registro], clave(), null]);
    await s.uno(CONFIRMAR, [[registro], clave(), null]);
    expect(await s.dinero(pago)).toMatchObject({
      monto: 55_000,
      confirmado: 55_000,
      sin_entregar: 0,
    });
    await s.como(cuenta(2));
    await s.rechaza(/Solo un administrador/, AJUSTAR, [pago, "pago", -1, "x", clave()]);
  });
});

describe("quién registra y quién recibe", () => {
  prueba("un administrador registra pagos que recibieron otros", async (s) => {
    await s.como(cuenta(1));
    const { registro } = await s.persona();
    for (const receptor of [ANDRES, PAOLA, LAURA]) await s.pagar(registro, 10_000, receptor);
    expect(
      await s.sql(
        "select registrador, receptor, estado_entrega from historial_pagos where registro_id = $1 order by receptor",
        [registro],
      ),
    ).toEqual([
      { registrador: "Laura Gómez", receptor: "Andrés Rojas", estado_entrega: "sin_entregar" },
      { registrador: "Laura Gómez", receptor: "Laura Gómez", estado_entrega: "confirmado" },
      { registrador: "Laura Gómez", receptor: "Paola Herrera", estado_entrega: "sin_entregar" },
    ]);
  });
});

describe("importación", () => {
  const IMPORTAR = "select importar_personas($1, $2, $3, $4) as id";
  prueba("acumula pagos, reparte cambios de total y guarda todo o nada", async (s) => {
    await s.como(cuenta(1));
    const listado = await s.listado();
    const registro = await s.guardar(listado, "Ana Ríos", [
      { concepto: "Pollo", monto: 30_000 },
      { concepto: "Huevos", monto: 20_000 },
    ]);
    const importar = (filas: Fila[]) => [listado, JSON.stringify(filas), LAURA, clave()];
    const montos = async () =>
      (
        await s.sql("select monto from productos where registro_id = $1 order by posicion", [
          registro,
        ])
      ).map(({ monto }) => monto);

    await s.uno(
      IMPORTAR,
      importar([
        { nombre: "ANA RIOS", total: 60_000, pagado: 10_000, metodo: "Nequi" },
        { nombre: "Beto", total: 5_000, pagado: 5_000 },
      ]),
    );
    expect(await montos()).toEqual([30_000, 30_000]);
    expect(await s.saldo(registro)).toMatchObject({ total: 60_000, pagado: 10_000 });
    await s.uno(IMPORTAR, importar([{ nombre: "Ana Ríos", total: 25_000, pagado: 25_000 }]));
    expect(await montos()).toEqual([24_999, 1]);
    expect(await s.saldo(registro)).toMatchObject({ debe: 0, estado_pago: "pagado" });

    await s.rechaza(
      /ya tiene pagos por más/,
      IMPORTAR,
      importar([
        { nombre: "AAA nueva", total: 1_000, pagado: 0 },
        { nombre: "Ana Ríos", total: 25_000, pagado: 1_000 },
      ]),
    );
    expect(await s.sql("select id from clientes where nombre = 'AAA nueva'")).toEqual([]);
    await s.rechaza(
      /varias veces/,
      IMPORTAR,
      importar([
        { nombre: "Eva", total: 1, pagado: 0 },
        { nombre: "EVA", total: 2, pagado: 0 },
      ]),
    );
    await s.rechaza(/Revisa el pago/, IMPORTAR, importar([{ nombre: "Eva", total: 1, pagado: 2 }]));
  });
});

describe("búsqueda y totales", () => {
  prueba("reúnen a cada cliente en todos sus listados", async (s) => {
    await s.como(cuenta(1));
    const compra = await s.persona(80_000, "Zoe Única");
    await s.persona(30_000, "Zoe Única", "prestamo");
    await s.pagar(compra.registro, 50_000, LAURA);
    expect(
      await s.uno(
        "select registros, debe, debe_ventas, debe_prestamos from resumen_clientes where nombre_normalizado like '%unica%'",
      ),
    ).toEqual({ registros: 2, debe: 60_000, debe_ventas: 30_000, debe_prestamos: 30_000 });
    const totales = await s.uno<Fila>(
      "select sum(total) = (select sum(total) from resumen_listados) as cuadra from resumen_espacios",
    );
    expect(totales.cuadra).toBe(true);
  });
});
