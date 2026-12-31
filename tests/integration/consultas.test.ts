/** Las consultas paginadas de PostgreSQL deben dar lo mismo que la demostración. */
import { describe, expect } from "vitest";
import * as consultas from "@/mocks/consultas";
import { crearSemilla } from "@/mocks/semilla";
import { respuestaClientes } from "@/modules/clientes/validations/respuestas";
import { respuestaTraslados } from "@/modules/entregas/validations/respuestas";
import {
  foto,
  respuestaNegocio,
  respuestaRegistros,
  respuestaResumen,
} from "@/modules/espacios/validations/respuestas";
import { respuestaCaja, respuestaMovimientos } from "@/modules/movimientos/validations/respuestas";
import { respuestaPagos } from "@/modules/pagos/validations/respuestas";
import type { EspacioDemo } from "@/mocks/espacio-demo";
import {
  ANDRES,
  clave,
  CONFIRMAR,
  cuenta,
  ENTREGAR,
  ESPACIO,
  LAURA,
  PAGAR,
  prepararBase,
  prueba,
  type Sesion,
} from "./sesion";

prepararBase();

const demo: EspacioDemo = crearSemilla();
interface Pagina {
  filas: Record<string, unknown>[];
  total: number;
  monto?: number;
  debe?: number;
}
async function llamar<T = Pagina>(s: Sesion, funcion: string, argumentos = "") {
  const { datos } = await s.uno<{ datos: T }>(
    `select ${funcion}($1${argumentos && `, ${argumentos}`}) as datos`,
    [ESPACIO],
  );
  return datos;
}
const metodo = async (s: Sesion, nombre: string) =>
  (await s.uno<{ id: string }>("select id from metodos_pago where nombre = $1", [nombre])).id;

describe("paridad con la demostración", () => {
  prueba("resumen, caja y listas dan los mismos totales", async (s) => {
    await s.como(cuenta(1));
    const { venta, prestamo, deudores, pagos } = consultas.resumen(demo);
    const enBase = await llamar<Record<string, unknown>>(s, "resumen_negocio");
    expect(enBase).toMatchObject({ deudores, pagos });
    const texto = JSON.stringify(enBase);
    for (const clase of [venta, prestamo]) {
      for (const valor of [clase.total, clase.pagado, clase.sinEntregar]) {
        expect(texto).toContain(String(valor));
      }
    }
    const { ingresos, gastos } = consultas.caja(demo, "2000-01-01");
    expect(await llamar(s, "resumen_caja", "'2000-01-01'")).toMatchObject({ ingresos, gastos });

    const enDemo = consultas.pagos(demo, {});
    expect(await llamar(s, "buscar_pagos")).toMatchObject({
      total: enDemo.total,
      monto: enDemo.monto,
    });
    const clientes = consultas.clientes(demo, {});
    expect(await llamar(s, "buscar_clientes")).toMatchObject({
      total: clientes.total,
      debe: clientes.debe,
    });
    expect((await llamar(s, "buscar_movimientos")).total).toBe(
      consultas.movimientos(demo, {}).total,
    );
    expect((await llamar(s, "historial_traslados")).total).toBe(
      consultas.traslados(demo, {}).total,
    );
  });

  prueba("los filtros eligen a las mismas personas", async (s) => {
    await s.como(cuenta(1));
    for (const listado of demo.listados) {
      for (const estado of ["pendiente", "parcial", "pagado"] as const) {
        const filas = await s.sql<{ nombre: string }>(
          `select f.cliente as nombre from filas_registros f join listados l on l.id = f.listado_id
           where l.nombre = $1 and f.estado_pago::text = $2 order by 1`,
          [listado.nombre, estado],
        );
        const esperadas = consultas.registros(demo, listado.id, { estado, porPagina: 200 }).filas;
        expect(filas.map(({ nombre }) => nombre).sort(), `${listado.nombre} ${estado}`).toEqual(
          esperadas.map(({ cliente }) => cliente).sort(),
        );
      }
    }
    for (const q of ["ana", "pollos", "zzz"]) {
      expect((await llamar(s, "buscar_pagos", `0, 50, '${q}'`)).total, q).toBe(
        consultas.pagos(demo, { q }).total,
      );
      expect((await llamar(s, "buscar_clientes", `0, 50, '${q}'`)).total, q).toBe(
        consultas.clientes(demo, { q }).total,
      );
    }
    const nequi = await metodo(s, "Nequi");
    const idDemo = consultas.negocio(demo).metodos.find(({ nombre }) => nombre === "Nequi")!.id;
    expect((await llamar(s, "buscar_pagos", `p_metodo_id => '${nequi}'`)).total).toBe(
      consultas.pagos(demo, { metodoId: idDemo }).total,
    );
  });

  prueba("las páginas no repiten ni pierden filas", async (s) => {
    await s.como(cuenta(1));
    for (const funcion of ["buscar_pagos", "buscar_movimientos", "buscar_clientes"]) {
      const { total, filas } = await llamar(s, funcion, "0, 200");
      const vistas: string[] = [];
      for (let desde = 0; desde < total; desde += 7) {
        const parte = await llamar(s, funcion, `${desde}, 7`);
        expect(parte.total).toBe(total);
        vistas.push(...parte.filas.map((fila) => JSON.stringify(fila)));
      }
      expect(vistas, funcion).toEqual(filas.map((fila) => JSON.stringify(fila)));
    }
  });
});

describe("los esquemas de respuesta describen lo que PostgreSQL devuelve", () => {
  prueba("en todas las funciones, sin descartar nada que llegue al navegador", async (s) => {
    await s.como(cuenta(1));
    // Estas respuestas pasan enteras: con el esquema no se puede perder ni un campo.
    const enteras = {
      resumen_negocio: [respuestaResumen, ""],
      buscar_pagos: [respuestaPagos, "0, 200"],
      buscar_clientes: [respuestaClientes, "0, 200"],
      buscar_movimientos: [respuestaMovimientos, "0, 200"],
      historial_traslados: [respuestaTraslados, "0, 200"],
      resumen_caja: [respuestaCaja, "'2000-01-01'"],
    } as const;
    for (const [funcion, [esquema, argumentos]] of Object.entries(enteras)) {
      const datos = await llamar<Partial<Pagina>>(s, funcion, argumentos);
      if (datos.filas) expect(datos.filas.length, funcion).toBeGreaterThan(0);
      expect(esquema.parse(datos), funcion).toEqual(datos);
    }
    expect(respuestaNegocio.parse(await llamar(s, "datos_negocio"))).toMatchObject({
      espacio: { id: ESPACIO },
    });
  });

  prueba(
    "también una persona con pagos, ajustes, entregas, confirmaciones y cambios",
    async (s) => {
      await s.como(cuenta(1));
      const { listado, registro } = await s.persona(80_000);
      const pago = await s.pagar(registro, 50_000, ANDRES);
      await s.guardar(
        listado,
        "Persona de prueba",
        [{ concepto: "Alas", monto: 90_000 }],
        registro,
      );
      await s.uno(ENTREGAR, [[registro], clave(), 30_000]);
      await s.uno(CONFIRMAR, [[registro], clave(), 10_000]);
      await s.uno("select registrar_ajuste($1, 'pago', -5000, 'Se contó mal', $2)", [
        pago,
        clave(),
      ]);

      const datos = respuestaRegistros.parse(
        await llamar(s, "datos_registros", `p_registro_id => '${registro}'`),
      );
      expect(datos).toMatchObject({
        total: 1,
        pagos: [{ pago_id: pago, monto_neto: 45_000 }],
        cambios: [{ antes: { total: 80_000 }, despues: { total: 90_000 } }],
        ajustes: [{ monto: -5_000, motivo: "Se contó mal" }],
      });
      expect(datos.entregas).toHaveLength(1);
      expect(datos.confirmaciones).toHaveLength(1);
      // La foto de una edición es JSON libre en la tabla: se comprueba al leerla.
      expect(() => foto.parse({ cliente: "Ana" })).toThrow();
    },
  );
});

describe("métodos de pago", () => {
  prueba("uno propio se crea, se usa, se renombra y no se repite", async (s) => {
    await s.como(cuenta(1));
    const { id } = await s.uno<{ id: string }>("select guardar_metodo($1, ' Banco  X ') as id", [
      ESPACIO,
    ]);
    await s.rechaza(/Ya existe/, "select guardar_metodo($1, 'BANCO x')", [ESPACIO]);
    await s.rechaza(/Ya existe/, "select guardar_metodo($1, 'nequi')", [ESPACIO]);
    const { registro } = await s.persona(10_000);
    await s.sql(PAGAR, [registro, 1_000, "Banco X", LAURA, clave()]);
    await s.sql("select guardar_metodo($1, 'Banco Y', true, $2)", [ESPACIO, id]);
    const { filas } = await llamar(s, "buscar_pagos", `p_registro_id => '${registro}'`);
    expect(filas[0]).toMatchObject({ metodo: "Banco Y" });

    await s.como(cuenta(4));
    expect(await s.sql("select id from metodos_pago where id = $1", [id])).toEqual([]);
  });

  prueba("ocultar uno común solo afecta a este negocio, y siempre queda alguno", async (s) => {
    await s.como(cuenta(4));
    const { id: ajeno } = await s.uno<{ id: string }>(
      "select crear_espacio('Ajeno', 'Ajena', gen_random_uuid()) as id",
    );
    await s.como(cuenta(1));
    const comunes = await s.sql<{ id: string; nombre: string }>(
      "select id, nombre from metodos_pago where espacio_id is null order by posicion",
    );
    const [efectivo, ...otros] = comunes;
    await s.sql("select configurar_espacio($1, $2)", [
      ESPACIO,
      { metodo_predeterminado_id: efectivo!.id },
    ]);
    const ocultar = "select guardar_metodo($1, $2, false, $3)";
    await s.sql(ocultar, [ESPACIO, efectivo!.nombre, efectivo!.id]);
    expect(await s.uno("select metodo_predeterminado_id as id from espacios")).toEqual({
      id: null,
    });
    const { registro } = await s.persona(10_000);
    await s.rechaza(/método de pago válido/, PAGAR, [registro, 1, "Efectivo", LAURA, clave()]);
    for (const { id, nombre } of otros.slice(1)) await s.sql(ocultar, [ESPACIO, nombre, id]);
    await s.rechaza(/al menos un método/, ocultar, [ESPACIO, otros[0]!.nombre, otros[0]!.id]);

    await s.como(cuenta(4));
    const { datos } = await s.uno<{ datos: { metodos: { activo: boolean }[] } }>(
      "select datos_negocio($1) as datos",
      [ajeno],
    );
    expect(datos.metodos.map(({ activo }) => activo)).toEqual(comunes.map(() => true));
  });
});

describe("configuración y duplicado", () => {
  prueba("cambia solo lo que se envía, y solo un administrador", async (s) => {
    await s.como(cuenta(1));
    const configurar = "select configurar_espacio($1, $2)";
    await s.sql(configurar, [
      ESPACIO,
      { nombre: "La 45", precio_libra: 9_500, nota_cobro: "Hola" },
    ]);
    await s.sql(configurar, [ESPACIO, { precio_libra: null }]);
    expect(await s.uno("select nombre, precio_libra, nota_cobro, moneda from espacios")).toEqual({
      nombre: "La 45",
      precio_libra: null,
      nota_cobro: "Hola",
      moneda: "COP",
    });
    await s.rechaza(/violates check/, configurar, [ESPACIO, { moneda: "EUR" }]);
    await s.rechaza(/violates check/, configurar, [ESPACIO, { nombre: " " }]);
    await s.rechaza(/permission denied/, "update espacios set nombre = 'X'");
    await s.como(cuenta(2));
    await s.rechaza(/Solo un administrador/i, configurar, [ESPACIO, { nombre: "X" }]);
    await s.rechaza(/Solo un administrador/i, "select guardar_metodo($1, 'X')", [ESPACIO]);
  });

  prueba("duplicar copia la estructura sin compras ni pagos, y una sola vez", async (s) => {
    await s.como(cuenta(1));
    const original = await s.listado("venta", 9_500);
    const registro = await s.guardar(original, "Ana", [{ concepto: "Pollo", monto: 10_000 }]);
    await s.pagar(registro, 4_000, LAURA);
    const unaClave = clave();
    const duplicar = "select duplicar_listado($1, $2, $3, $4) as id";
    const { id } = await s.uno<{ id: string }>(duplicar, [original, "Copia", true, unaClave]);
    expect(await s.uno(duplicar, [original, "Copia", true, unaClave])).toEqual({ id });
    expect(
      await s.uno(
        `select l.nombre, l.precio, r.personas, r.total, r.pagado
         from listados l join resumen_listados r on r.listado_id = l.id where l.id = $1`,
        [id],
      ),
    ).toEqual({ nombre: "Copia", precio: 9_500, personas: 1, total: 0, pagado: 0 });
    expect(await s.saldo(registro)).toMatchObject({ total: 10_000, pagado: 4_000 });
    const vacio = await s.uno<{ id: string }>(duplicar, [original, "Vacía", false, clave()]);
    expect(await s.sql("select id from registros where listado_id = $1", [vacio.id])).toEqual([]);
  });
});

describe("todo el dinero de un cobrador", () => {
  prueba("se entrega y se confirma sin enviar la lista, y repetirlo no lo duplica", async (s) => {
    const conCobrador = "select registrar_entrega(null, $1, null, $2) as id";
    const pendiente = async () =>
      s.sql<{ sin_entregar: number; por_confirmar: number }>(
        "select sin_entregar, por_confirmar from dinero_disponible($1, null, $2)",
        [ESPACIO, ANDRES],
      );
    await s.como(cuenta(2));
    const { registro } = await s.persona(20_000);
    await s.pagar(registro, 20_000, ANDRES);
    const [antes] = await pendiente();
    const unaClave = clave();
    const { id } = await s.uno<{ id: string }>(conCobrador, [unaClave, ANDRES]);
    expect(await s.uno(conCobrador, [unaClave, ANDRES])).toEqual({ id });
    expect(await pendiente()).toEqual([
      { sin_entregar: 0, por_confirmar: antes!.sin_entregar + antes!.por_confirmar },
    ]);
    await s.rechaza(/./, "select registrar_entrega(null, $1, null, $2)", [clave(), LAURA]);
    await s.rechaza(/./, ENTREGAR, [null, clave(), null]);

    await s.como(cuenta(1));
    await s.sql("select confirmar_recepcion(null, $1, null, $2)", [clave(), ANDRES]);
    expect(await pendiente()).toEqual([]);
    await s.rechaza(/./, CONFIRMAR, [null, clave(), null]);
  });
});
