import { describe, expect, it } from "vitest";
import {
  guardarPersona,
  guardarResponsable,
  importarPersonas,
  registrarEntrega,
  registrarPago,
} from "@/mocks/operaciones";
import { idDemo } from "@/mocks/id-demo";
import { crearSemilla } from "@/mocks/semilla";
import { esImportable, revisarImportacion } from "@/modules/listados/validations/importacion";
import type { Espacio } from "@/types/cobros";
import { formatoCop, formatoCopCompacto, leerCop } from "@/utils/dinero";
import { formatoPeso, leerPeso } from "@/utils/peso";
import {
  calcularEstadoDinero,
  nombrePersona,
  pagadoRegistro,
  resumir,
  saldoRegistro,
  totalRegistro,
} from "@/utils/saldos";

const buscar = (espacio: Espacio, listadoId: string, nombre: string) => {
  const registro = espacio.registros.find(
    (r) => r.listadoId === listadoId && nombrePersona(espacio, r.personaId) === nombre,
  );
  if (!registro) throw new Error(`Falta ${nombre}`);
  return registro;
};
const resumen = (espacio: Espacio) => resumir(espacio.registros, calcularEstadoDinero(espacio));

describe("dinero", () => {
  it.each([
    ["50000", 50_000],
    ["$ 50.000", 50_000],
    ["1,250,000", 1_250_000],
    ["50.000,00", 50_000],
    ["12,5", 0],
    ["1.25.000", 0],
    ["-500", 0],
    ["0", 0],
  ])("lee %s", (texto, esperado) => expect(leerCop(texto)).toBe(esperado));

  it("da formato", () => {
    expect(formatoCop(1_234_567)).toBe("$1.234.567");
    expect(formatoCopCompacto(150_000)).toBe("$150 mil");
    expect(formatoCopCompacto(1_200_000)).toBe("$1,2 M");
  });
});

describe("peso", () => {
  it.each([
    ["5,5", "", 88],
    ["5½", "", 88],
    ["5 1/2", "", 88],
    ["6", "12", 108],
    ["", "8", 8],
  ])("lee %s lb y %s oz", (lb, oz, esperado) => expect(leerPeso(lb, oz)).toBe(esperado));

  it("distingue vacío de inválido", () => {
    expect(leerPeso("", "")).toBeUndefined();
    expect(leerPeso("abc")).toBeNull();
    expect(leerPeso("0")).toBeNull();
  });

  it("da formato", () => {
    expect(formatoPeso(88)).toBe("5½ lb");
    expect(formatoPeso(108)).toBe("6 lb y 12 oz");
    expect(formatoPeso(8)).toBe("½ lb");
  });
});

describe("datos de ejemplo", () => {
  it("cuadran y muestran todos los estados", () => {
    const espacio = crearSemilla();
    for (const registro of espacio.registros) {
      expect(saldoRegistro(registro)).toBeGreaterThanOrEqual(0);
      for (const { fecha } of registro.pagos) expect(Date.parse(fecha)).toBeLessThan(Date.now());
    }
    const r = resumen(espacio);
    expect(r.confirmado + r.sinEntregar + r.porConfirmar).toBe(r.pagado);
    expect(Math.min(r.debe, r.confirmado, r.sinEntregar, r.porConfirmar)).toBeGreaterThan(0);
  });
});

describe("personas", () => {
  it("añade productos a quien ya está en el listado", () => {
    const antes = crearSemilla();
    const { espacio, registro } = guardarPersona(antes, idDemo("pollos-2"), {
      nombre: "  carlos perez ",
      productos: [{ concepto: "Alas", monto: 20_000 }],
    });
    expect(espacio.registros).toHaveLength(antes.registros.length);
    expect(espacio.personas).toHaveLength(antes.personas.length);
    expect(totalRegistro(registro)).toBe(72_250);
  });

  it("al editar corrige el nombre, anota el cambio y protege lo pagado", () => {
    const antes = crearSemilla();
    const previo = buscar(antes, idDemo("pollos-2"), "Carlos Pérez");
    const editar = (monto: number) =>
      guardarPersona(antes, idDemo("pollos-2"), {
        nombre: "Carlos Perez",
        registroId: previo.id,
        productos: [{ id: previo.productos[0]?.id, concepto: "Pollo", monto }],
      });
    const { espacio, registro } = editar(60_000);
    expect(nombrePersona(espacio, registro.personaId)).toBe("Carlos Perez");
    expect(registro.cambios).toHaveLength(1);
    expect(() => editar(50_000)).toThrow("ya pagó");
  });
});

describe("pagos y entregas", () => {
  it("pagar todo se rechaza si el saldo ya no es el que se vio", () => {
    const antes = crearSemilla();
    const { id } = buscar(antes, idDemo("pollos-2"), "Yesid Castro");
    const pago = { metodo: "Efectivo", receptorId: idDemo("laura") };
    const trasAbono = registrarPago(antes, id, { ...pago, monto: 8_000 });
    const todo = (saldo: number) => registrarPago(trasAbono, id, { ...pago, monto: null, saldo });
    expect(() => todo(38_000)).toThrow("El saldo cambió: ahora debe $30.000.");
    expect(
      todo(30_000)
        .registros.find((r) => r.id === id)
        ?.pagos.at(-1),
    ).toMatchObject({
      tipo: "completo",
      monto: 30_000,
    });
  });

  it("un cobrador debe entregar y un administrador confirma, también por partes", () => {
    let espacio = crearSemilla();
    const { id } = buscar(espacio, idDemo("pollos-2"), "Yesid Castro");
    const estado = () =>
      resumir(
        espacio.registros.filter((r) => r.id === id),
        calcularEstadoDinero(espacio),
      );

    espacio = registrarPago(espacio, id, {
      monto: 30_000,
      metodo: "Efectivo",
      receptorId: idDemo("andres"),
    });
    expect(estado()).toMatchObject({ debe: 8_000, sinEntregar: 30_000, confirmado: 0 });

    espacio = registrarEntrega(espacio, { accion: "entregar", registroIds: [id], monto: 20_000 });
    expect(estado()).toMatchObject({ sinEntregar: 10_000, porConfirmar: 20_000 });

    espacio = registrarEntrega(espacio, { accion: "confirmar", registroIds: [id], monto: 25_000 });
    expect(estado()).toMatchObject({ sinEntregar: 5_000, porConfirmar: 0, confirmado: 25_000 });

    expect(() =>
      registrarEntrega(espacio, { accion: "confirmar", registroIds: [id], monto: 5_001 }),
    ).toThrow("superar");
    expect(() =>
      registrarPago(espacio, id, { monto: 8_001, metodo: "Nequi", receptorId: idDemo("laura") }),
    ).toThrow("saldo pendiente");
  });

  it("un cobrador no puede confirmar ni entregar dinero ajeno", () => {
    const espacio = { ...crearSemilla(), responsableActivoId: idDemo("paola") };
    const { id } = buscar(espacio, idDemo("pollos-2"), "Marta Lucía Cárdenas");
    for (const accion of ["confirmar", "entregar"] as const) {
      expect(() => registrarEntrega(espacio, { accion, registroIds: [id], monto: null })).toThrow();
    }
  });

  it("siempre queda un administrador", () => {
    expect(() =>
      guardarResponsable(crearSemilla(), { id: idDemo("laura"), nombre: "Laura", rol: "Cobrador" }),
    ).toThrow("administrador");
  });
});

describe("importación", () => {
  const revisar = (espacio: Espacio, texto: string, listadoId = idDemo("pollos-2")) => {
    const listado = espacio.listados.find(({ id }) => id === listadoId);
    if (!listado) throw new Error("Falta el listado");
    const actuales = espacio.registros
      .filter((registro) => registro.listadoId === listadoId)
      .map((registro) => ({
        nombre: nombrePersona(espacio, registro.personaId),
        total: totalRegistro(registro),
        pagado: pagadoRegistro(registro),
      }));
    return revisarImportacion(listado, actuales, texto);
  };

  it("interpreta valores, pagos y pesos", () => {
    const { filas } = revisar(
      crearSemilla(),
      [
        "1. Camila Ruiz — $50.000 ✅",
        "Cristian Díaz — $41.500 — abonó $11.500 nequi",
        "Dito — 2,5 lb",
        "Pedro Gil 5 lb 12 oz",
        "Nora 60.000 debe 20.000",
        "$20.000",
        "Repetido 10.000",
        "repetido 12.000",
        "Berta 3 kg",
      ].join("\n"),
    );
    expect(
      filas.map(({ nombre, total, pagado, estado }) => [nombre, total, pagado, estado]),
    ).toEqual([
      ["Camila Ruiz", 50_000, 50_000, "Nueva"],
      ["Cristian Díaz", 41_500, 11_500, "Nueva"],
      ["Dito", 23_750, 0, "Nueva"],
      ["Pedro Gil", 54_625, 0, "Nueva"],
      ["Nora", 60_000, 40_000, "Nueva"],
      ["", 20_000, 0, "Revisar"],
      ["Repetido", 10_000, 0, "Posible duplicado"],
      ["repetido", 12_000, 0, "Posible duplicado"],
      ["Berta", 3, 0, "Revisar"],
    ]);
    expect(filas[1]?.metodo).toBe("Nequi");
  });

  it("actualiza a quien ya existe sin perder productos ni duplicar pagos", () => {
    const antes = crearSemilla();
    const { filas } = revisar(antes, "Diana Marcela Ortiz 80.000 abonó 60.000\nLuz Marina Vega");
    expect(filas.map(({ estado }) => estado)).toEqual(["Modificada", "Sin cambios"]);
    const despues = importarPersonas(antes, idDemo("pollos-2"), {
      filas: filas.filter(esImportable),
      receptorId: idDemo("laura"),
    });
    const diana = buscar(despues, idDemo("pollos-2"), "Diana Marcela Ortiz");
    expect(diana.productos).toHaveLength(2);
    expect(totalRegistro(diana)).toBe(80_000);
    expect(pagadoRegistro(diana)).toBe(60_000);
  });
});
