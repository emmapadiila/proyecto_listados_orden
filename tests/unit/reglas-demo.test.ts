/** La demostración debe rechazar lo mismo que PostgreSQL. */
import { describe, expect, it } from "vitest";
import {
  activarResponsable,
  ajustarPago,
  anular,
  archivarListado,
  crearNegocio,
  guardarPersona,
  guardarResponsable,
  registrarEntrega,
  registrarMovimiento,
  registrarPago,
} from "@/mocks/operaciones";
import { respuestaRegistros } from "@/modules/espacios/validations/respuestas";
import { idDemo } from "@/mocks/id-demo";
import { crearSemilla } from "@/mocks/semilla";
import { aDetalle } from "@/modules/espacios/services/adaptador";
import { rutaSegura } from "@/modules/sesion/validations/ruta-segura";
import type { Espacio } from "@/types/cobros";
import { diaColombia, fechaDia } from "@/utils/fechas";
import { calcularEstadoDinero, estaVencido, resumir, saldoRegistro } from "@/utils/saldos";

const conPago = (espacio: Espacio, rol: "Administrador" | "Cobrador") => {
  const dinero = calcularEstadoDinero(espacio);
  for (const registro of espacio.registros) {
    for (const pago of registro.pagos) {
      if (pago.rolReceptor === rol && !dinero.entregado.get(pago.id)) return { registro, pago };
    }
  }
  throw new Error("Falta un pago de ejemplo.");
};
const resumen = (espacio: Espacio) => resumir(espacio.registros, calcularEstadoDinero(espacio));

describe("archivar listados", () => {
  it("deja el listado en solo lectura, permite mover su dinero y se puede deshacer", () => {
    const antes = crearSemilla();
    const espacio = archivarListado(antes, idDemo("pollos-2"), true);
    const registros = espacio.registros.filter((r) => r.listadoId === idDemo("pollos-2"));
    const deudor = registros.find((r) => saldoRegistro(r) > 0)!;
    const pagar = (en: Espacio) =>
      registrarPago(en, deudor.id, { monto: 1_000, metodo: "Otro", receptorId: idDemo("laura") });
    expect(() => pagar(espacio)).toThrow("archivado");
    expect(() =>
      guardarPersona(espacio, idDemo("pollos-2"), {
        nombre: "Ana",
        productos: [{ concepto: "Pollo", monto: 1 }],
      }),
    ).toThrow("archivado");
    const registroIds = registros.map(({ id }) => id);
    expect(() =>
      registrarEntrega(espacio, { accion: "confirmar", registroIds, monto: null }),
    ).not.toThrow();
    expect(resumen(espacio)).toEqual(resumen(antes));
    expect(() => pagar(archivarListado(espacio, idDemo("pollos-2"), false))).not.toThrow();
  });
});

describe("permisos de un cobrador", () => {
  const espacio = activarResponsable(crearSemilla(), idDemo("andres"));
  const deudor = espacio.registros.find((r) => saldoRegistro(r) > 0)!;

  it("solo registra dinero que recibió", () => {
    const pagar = (receptorId: string) =>
      registrarPago(espacio, deudor.id, { monto: 1_000, metodo: "Nequi", receptorId });
    expect(() => pagar(idDemo("laura"))).toThrow("solo puedes registrar");
    expect(() => pagar(idDemo("andres"))).not.toThrow();
  });

  it("no archiva, no corrige, no anula y no gestiona responsables", () => {
    const { pago } = conPago(espacio, "Administrador");
    const ajuste = { tipo: "pago", monto: -1, motivo: "x" } as const;
    for (const operacion of [
      () => archivarListado(espacio, idDemo("pollos-2"), true),
      () => ajustarPago(espacio, pago.id, ajuste),
      () => anular(espacio, "movimiento", "x", "x"),
      () => guardarResponsable(espacio, { nombre: "Ana", rol: "Administrador" }),
    ]) {
      expect(operacion).toThrow("Solo un administrador");
    }
  });
});

describe("correcciones", () => {
  it("un pago del administrador se ajusta, no se anula", () => {
    const espacio = crearSemilla();
    const { registro, pago } = conPago(espacio, "Administrador");
    expect(() => anular(espacio, "pago", pago.id, "Error")).toThrow("ajuste");
    const nuevo = ajustarPago(espacio, pago.id, { tipo: "pago", monto: -1_000, motivo: "Error" });
    expect(resumen(nuevo).debe).toBe(resumen(espacio).debe + 1_000);
    expect(resumen(nuevo).confirmado).toBe(resumen(espacio).confirmado - 1_000);
    const deMas = saldoRegistro(registro) + 1;
    expect(() =>
      ajustarPago(espacio, pago.id, { tipo: "pago", monto: deMas, motivo: "Error" }),
    ).toThrow("no puede superar");
  });

  it("lo que un cobrador no ha entregado se anula, no se ajusta", () => {
    const espacio = crearSemilla();
    const { pago } = conPago(espacio, "Cobrador");
    const ajuste = { tipo: "pago", monto: -1, motivo: "Error" } as const;
    expect(() => ajustarPago(espacio, pago.id, ajuste)).toThrow("aún no se ha confirmado");
    const nuevo = anular(espacio, "pago", pago.id, "Error");
    expect(resumen(nuevo).pagado).toBe(resumen(espacio).pagado - pago.monto);
  });

  it("dinero confirmado que no llegó vuelve al cobrador", () => {
    let espacio = crearSemilla();
    const { registro, pago } = conPago(espacio, "Cobrador");
    const antes = resumen(espacio);
    espacio = registrarEntrega(espacio, {
      accion: "confirmar",
      registroIds: [registro.id],
      monto: null,
    });
    espacio = ajustarPago(espacio, pago.id, { tipo: "recepcion", monto: -500, motivo: "Faltó" });
    const despues = resumen(espacio);
    expect(despues.pagado).toBe(antes.pagado);
    expect(despues.sinEntregar).toBe(antes.sinEntregar - pago.monto + 500);
    expect(despues.confirmado + despues.sinEntregar + despues.porConfirmar).toBe(despues.pagado);
    const deMas = { tipo: "recepcion", monto: -pago.monto, motivo: "x" } as const;
    expect(() => ajustarPago(espacio, pago.id, deMas)).toThrow("supera el dinero disponible");
  });

  it("una entrega sin confirmar se anula y el dinero vuelve al cobrador", () => {
    const antes = crearSemilla();
    const { registro } = conPago(antes, "Cobrador");
    const entregado = registrarEntrega(antes, {
      accion: "entregar",
      registroIds: [registro.id],
      monto: null,
    });
    const { id } = entregado.entregas.at(-1)!;
    expect(resumen(anular(entregado, "entrega", id, "Error"))).toEqual(resumen(antes));
    const confirmado = registrarEntrega(entregado, {
      accion: "confirmar",
      registroIds: [registro.id],
      monto: null,
    });
    expect(() => anular(confirmado, "entrega", id, "Error")).toThrow("ya se confirmó");
  });

  it("anula un movimiento manual", () => {
    const antes = crearSemilla();
    const espacio = registrarMovimiento(antes, { tipo: "gasto", titulo: "Hielo", monto: 5 });
    const { id } = espacio.movimientos[0]!;
    expect(anular(espacio, "movimiento", id, "Error").movimientos).toEqual(antes.movimientos);
  });
});

describe("préstamos con fecha", () => {
  const prestamo = crearSemilla().listados.find(({ clase }) => clase === "prestamo")!;
  const guardar = (espacio: Espacio, datos: Partial<Parameters<typeof guardarPersona>[2]>) =>
    guardarPersona(espacio, prestamo.id, {
      nombre: "Ana Prueba",
      productos: [{ concepto: "Préstamo", monto: 1_000 }],
      ...datos,
    });

  it("la guarda, la conserva y la quita", () => {
    const { espacio, registro } = guardar(crearSemilla(), { fechaDevolucion: "2020-01-31" });
    expect(estaVencido(registro)).toBe(true);
    expect(guardar(espacio, {}).registro.fechaDevolucion).toBe("2020-01-31");
    const sinFecha = guardar(espacio, { registroId: registro.id, fechaDevolucion: null });
    expect(sinFecha.registro.fechaDevolucion).toBeUndefined();
    const deHoy = guardar(crearSemilla(), { fechaDevolucion: diaColombia() });
    expect(estaVencido(deHoy.registro)).toBe(false);
    expect(fechaDia("2027-01-15")).toBe("15 ene 2027");
  });

  it("no existe en las ventas", () => {
    expect(() =>
      guardarPersona(crearSemilla(), idDemo("pollos-2"), {
        nombre: "Ana",
        productos: [{ concepto: "Pollo", monto: 1 }],
        fechaDevolucion: "2027-01-01",
      }),
    ).toThrow("Solo los préstamos");
  });
});

describe("responsables inactivos", () => {
  it("conservan su historial pero no reciben pagos, y queda un administrador", () => {
    const espacio = guardarResponsable(crearSemilla(), {
      id: idDemo("andres"),
      nombre: "Andrés Rojas",
      rol: "Cobrador",
      activo: false,
    });
    const deudor = espacio.registros.find((r) => saldoRegistro(r) > 0)!;
    expect(() =>
      registrarPago(espacio, deudor.id, { monto: 1, metodo: "Otro", receptorId: idDemo("andres") }),
    ).toThrow("quién recibió");
    expect(() => activarResponsable(espacio, idDemo("andres"))).toThrow("ya no está disponible");
    expect(() =>
      guardarResponsable(espacio, {
        id: idDemo("laura"),
        nombre: "Laura",
        rol: "Administrador",
        activo: false,
      }),
    ).toThrow("al menos un administrador");
  });
});

it("un negocio nuevo empieza vacío, con su administrador", () => {
  const espacio = crearNegocio({ nombre: "Pollos La 45", responsable: "Ana" });
  expect(espacio.responsables).toMatchObject([{ nombre: "Ana", rol: "Administrador" }]);
  expect(resumen(espacio).total).toBe(0);
});

describe("destino después de iniciar sesión", () => {
  it.each([
    ["/pagos", "/pagos"],
    ["/listados/abc?x=1", "/listados/abc?x=1"],
    [undefined, "/listados"],
    ["https://otra.com", "/listados"],
    ["//otra.com", "/listados"],
    ["/\\otra.com", "/listados"],
    ["/\t/otra.com", "/listados"],
    ["/.//otra.com", "/listados"],
    ["javascript:alert(1)", "/listados"],
    ["/ingresar", "/listados"],
  ])("%s", (ruta, esperado) => expect(rutaSegura(ruta)).toBe(esperado));
});

it("las filas de PostgreSQL dan las mismas cuentas que la base", () => {
  const base = { espacio_id: "n", creado_en: "2026-12-01T10:00:00Z" };
  const pago = {
    pago_id: "p",
    registro_id: "r",
    tipo: "abono",
    monto: 1_000,
    monto_neto: 900,
    metodo: "Nequi",
    fecha: "2026-12-02T10:00:00Z",
    registrado_en: "2026-12-02T10:00:00Z",
    registrado_por: "c",
    receptor_id: "c",
    rol_receptor: "Cobrador",
  };
  const datos = {
    total: 1,
    cliente: null,
    listados: [
      {
        ...base,
        id: "l",
        nombre: "L",
        clase: "venta",
        precio: null,
        unidad: "libra",
        creado_por: "a",
        categoria_id: null,
        archivado_en: null,
      },
    ],
    clientes: [{ id: "k", nombre: "Ana" }],
    registros: [{ ...base, id: "r", listado_id: "l", cliente_id: "k", fecha_devolucion: null }],
    productos: [
      {
        ...base,
        id: "d",
        registro_id: "r",
        concepto: "Pollo",
        monto: 2_000,
        peso_oz: null,
        cantidad: null,
        registrado_por: "c",
      },
    ],
    pagos: [pago, { ...pago, pago_id: "anulado", monto_neto: 0 }],
    cambios: [],
    entregas: [{ ...base, id: "e", fecha: pago.fecha, registrado_por: "c" }],
    entrega_partidas: [{ entrega_id: "e", pago_id: "p", monto: 600 }],
    confirmaciones: [{ ...base, id: "f", fecha: pago.fecha, registrado_por: "a" }],
    confirmacion_partidas: [{ confirmacion_id: "f", entrega_id: "e", pago_id: "p", monto: 600 }],
    // El cliente pagó 100 menos de lo anotado.
    ajustes: [
      {
        id: "j",
        pago_id: "p",
        fecha: pago.fecha,
        registrado_por: "a",
        monto: -100,
        efecto_confirmado: -100,
        motivo: "Error",
      },
    ],
  };
  // Como en el servidor: se comprueba la forma antes de traducirla.
  const detalle = aDetalle(respuestaRegistros.parse(datos));
  expect(resumir(detalle.registros, calcularEstadoDinero(detalle))).toEqual({
    total: 2_000,
    pagado: 900,
    debe: 1_100,
    confirmado: 500,
    sinEntregar: 400,
    porConfirmar: 0,
  });
  expect(detalle.registros[0]?.pagos).toHaveLength(1);
  expect(detalle.registros[0]?.cambios[0]?.texto).toBe(
    "Corrección de un pago: −$100. Motivo: Error",
  );
});
