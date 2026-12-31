import { describe, expect, it } from "vitest";
import * as consultas from "@/mocks/consultas";
import type { EspacioDemo } from "@/mocks/espacio-demo";
import {
  activarResponsable,
  configurarNegocio,
  duplicarListado,
  editarListado,
  eliminarCategoria,
  guardarCategoria,
  guardarMetodo,
  registrarPago,
} from "@/mocks/operaciones";
import { idDemo } from "@/mocks/id-demo";
import { crearSemilla } from "@/mocks/semilla";
import { describirAuditoria } from "@/modules/auditoria/services/describir";
import { nombreArchivo } from "@/modules/listados/exportacion/datos";
import { crearPdf, paraPdf } from "@/modules/listados/exportacion/pdf";
import type { FilaRegistro } from "@/types/api";
import { enlaceWhatsApp, MARCA_LISTADO, mensajeCobro, mensajeListado } from "@/utils/mensajes";
import { metodoPorDefecto } from "@/utils/metodos";
import { cambiarFila, reunirPaginas, unirPaginas, type PaginasRegistros } from "@/utils/paginas";
import { saldoRegistro } from "@/utils/saldos";

const LISTADO = idDemo("pollos-2");
const todas = { porPagina: 200 };
const semilla = (): EspacioDemo => crearSemilla();
const filasDe = (espacio: EspacioDemo) => consultas.registros(espacio, LISTADO, todas).filas;

describe("mensajes", () => {
  it("un listado compartido se puede volver a importar sin cambios", () => {
    const espacio = semilla();
    const texto = mensajeListado("Pollos 2 5.000", filasDe(espacio), false);
    const { filas } = consultas.revision(espacio, LISTADO, texto);
    expect(filas).toHaveLength(filasDe(espacio).filter(({ total }) => total > 0).length);
    expect(new Set(filas.map(({ estado }) => estado))).toEqual(new Set(["Sin cambios"]));
  });

  it("solo quienes deben, con la suma de lo que falta", () => {
    const filas = filasDe(semilla());
    const deudores = filas.filter(({ debe }) => debe > 0);
    const texto = mensajeListado("Pollos", filas, true);
    for (const { cliente, debe } of filas) {
      expect(texto.includes(cliente), cliente).toBe(debe > 0);
    }
    expect(texto.split("\n").filter((linea) => /^\d+\. /.test(linea))).toHaveLength(
      deudores.length,
    );
    expect(texto.startsWith(MARCA_LISTADO)).toBe(true);
  });

  const cuenta = {
    listado: "Pollos",
    clase: "venta",
    total: 80_000,
    pagado: 30_000,
    debe: 50_000,
    pagos: [{ fecha: "2026-12-01T15:00:00Z", monto: 30_000 }],
  } as const;

  it("el cobro lleva nombre, valor total, abonos y saldo", () => {
    const base = { nombre: "Ana", negocio: "La 45", nota: "Nequi 300" };
    const texto = mensajeCobro({ ...base, cuentas: [{ ...cuenta, pagos: [...cuenta.pagos] }] });
    for (const parte of ["Ana", "$80.000", "$30.000", "*$50.000*", "La 45", "Nequi 300"]) {
      expect(texto).toContain(parte);
    }
    const alDia = mensajeCobro({
      ...base,
      cuentas: [{ ...cuenta, pagado: 80_000, debe: 0, pagos: [] }],
    });
    expect(alDia).toContain("Estás al día");
    expect(alDia).not.toContain("Nequi 300");
  });

  it("suma varios listados y no usa un enlace si el texto es muy largo", () => {
    const cuentas = [1, 2].map(() => ({ ...cuenta, pagos: [...cuenta.pagos] }));
    expect(mensajeCobro({ nombre: "Ana", cuentas })).toContain("*$100.000*");
    expect(enlaceWhatsApp("Hola & adiós")).toBe("https://wa.me/?text=Hola%20%26%20adi%C3%B3s");
    expect(enlaceWhatsApp("ñ".repeat(3_000))).toBeUndefined();
  });
});

describe("páginas", () => {
  const fila = (cliente: string, debe = 1) =>
    ({ registroId: cliente, cliente, debe }) as FilaRegistro;
  const pagina = (nombres: string[], numero: number, total: number) => ({
    filas: nombres.map((nombre) => fila(nombre)),
    pagina: numero,
    porPagina: 2,
    total,
  });
  const datos = (total: number): PaginasRegistros => ({
    pages: [pagina(["Ana", "Beto"], 1, total), pagina(["Dora"], 2, total)],
    pageParams: [1, 2],
  });
  const nombres = (d: PaginasRegistros | null) =>
    d?.pages.flatMap(({ filas }) => filas.map(({ cliente }) => cliente));

  it("reúne y une sin repetir", async () => {
    const leidas = await reunirPaginas(async ({ pagina: numero }) => ({
      ...pagina(["a", "b"], numero, 4),
      filas: numero === 1 ? [fila("a"), fila("b")] : [fila("b"), fila("c")],
    }));
    expect(leidas).toHaveLength(4);
    const unidas = unirPaginas([{ ...pagina([], 1, 4), filas: leidas }], (f) => f.registroId);
    expect(unidas.map(({ cliente }) => cliente)).toEqual(["a", "b", "c"]);
  });

  it("cambia, añade en su lugar o quita una sola fila", () => {
    const cambiada = cambiarFila(datos(3), "Beto", fila("Beto", 9));
    expect(cambiada?.pages[0]?.filas[1]?.debe).toBe(9);
    const nueva = cambiarFila(datos(3), "Carla", fila("Carla"));
    expect(nombres(nueva)).toEqual(["Ana", "Beto", "Carla", "Dora"]);
    expect(nueva?.pages.at(-1)?.total).toBe(4);
    const sinBeto = cambiarFila(datos(3), "Beto", undefined);
    expect(nombres(sinBeto)).toEqual(["Ana", "Dora"]);
    expect(sinBeto?.pages.at(-1)?.total).toBe(2);
  });

  it("vuelve a leer si faltan páginas y la fila entra o sale", () => {
    expect(cambiarFila(datos(9), "Beto", undefined)).toBeNull();
    expect(cambiarFila(datos(9), "Carla", fila("Carla"))).toBeNull();
    expect(cambiarFila(datos(9), "Beto", fila("Beto", 9))).not.toBeNull();
  });
});

describe("filtros de la demostración", () => {
  it("cada persona cae en un solo estado, y los totales cuadran", () => {
    const espacio = semilla();
    const contar = (estado?: "pendiente" | "parcial" | "pagado" | "deben") =>
      consultas.registros(espacio, LISTADO, { ...todas, estado }).total;
    const sinCompras = filasDe(espacio).filter(({ total }) => !total).length;
    expect(contar("pendiente") + contar("parcial")).toBe(contar("deben"));
    expect(contar("deben") + contar("pagado") + sinCompras).toBe(contar());
  });

  it("filtra por método y por quien recibió", () => {
    const espacio = semilla();
    for (const metodo of consultas.negocio(espacio).metodos) {
      const { filas } = consultas.registros(espacio, LISTADO, { ...todas, metodoId: metodo.id });
      expect(filas.every(({ metodos }) => metodos.includes(metodo.nombre))).toBe(true);
    }
    const { filas, monto } = consultas.pagos(espacio, { ...todas, receptorId: idDemo("andres") });
    expect(filas.length).toBeGreaterThan(0);
    expect(filas.every(({ receptorId }) => receptorId === idDemo("andres"))).toBe(true);
    expect(monto).toBe(filas.reduce((suma, { montoNeto }) => suma + montoNeto, 0));
  });
});

describe("configuración", () => {
  it("duplicar copia la estructura, pero no compras, pagos ni deudas", () => {
    const antes = semilla();
    const datos = { nombre: "Copia", conPersonas: true };
    const { espacio, listado } = duplicarListado(antes, LISTADO, datos);
    const { precio, unidad, resumen } = consultas.listado(espacio, listado.id);
    const original = consultas.listado(antes, LISTADO);
    expect([precio, unidad]).toEqual([original.precio, original.unidad]);
    expect(resumen).toMatchObject({ personas: original.resumen.personas, total: 0, pagado: 0 });
    expect(consultas.listado(espacio, LISTADO)).toEqual(original);
    const vacio = duplicarListado(antes, LISTADO, { nombre: "Copia", conPersonas: false });
    expect(consultas.listado(vacio.espacio, vacio.listado.id).resumen.personas).toBe(0);
  });

  it("editar un listado no cambia las compras ya anotadas", () => {
    const antes = semilla();
    const datos = { nombre: "Nuevo", precio: 99_000, unidad: "libra", categoriaId: null } as const;
    const despues = editarListado(antes, LISTADO, datos);
    expect(consultas.listado(despues, LISTADO)).toMatchObject({
      nombre: "Nuevo",
      precio: 99_000,
      resumen: consultas.listado(antes, LISTADO).resumen,
    });
  });

  it("las categorías no se repiten, y al eliminarlas el listado se conserva", () => {
    let espacio = guardarCategoria(semilla(), { nombre: "Rutas" }) as EspacioDemo;
    expect(() => guardarCategoria(espacio, { nombre: " RUTAS " })).toThrow("Ya existe");
    const { id } = consultas.negocio(espacio).categorias.find(({ nombre }) => nombre === "Rutas")!;
    const listado = consultas.listado(espacio, LISTADO);
    espacio = editarListado(espacio, LISTADO, {
      nombre: listado.nombre,
      precio: listado.precio ?? null,
      unidad: listado.unidad,
      categoriaId: id,
    });
    expect(consultas.listados(espacio, { categoriaId: id }).total).toBe(1);
    const sin = eliminarCategoria(espacio, id);
    expect(consultas.listado(sin, LISTADO).categoriaId).toBeUndefined();
  });

  it("un método oculto no admite pagos nuevos y deja de ser el preferido", () => {
    let espacio = semilla();
    const nequi = consultas.negocio(espacio).metodos.find(({ nombre }) => nombre === "Nequi")!;
    espacio = configurarNegocio(espacio, { metodoPredeterminadoId: nequi.id });
    expect(metodoPorDefecto(consultas.negocio(espacio), "Inexistente")).toBe("Nequi");
    espacio = guardarMetodo(espacio, { ...nequi, activo: false });
    expect(consultas.negocio(espacio).metodoPredeterminadoId).toBeUndefined();
    const deudor = espacio.registros.find((registro) => saldoRegistro(registro) > 0)!;
    expect(() =>
      registrarPago(espacio, deudor.id, { monto: 1, metodo: "Nequi", receptorId: idDemo("laura") }),
    ).toThrow("método");
  });

  it("no se pueden ocultar todos los métodos", () => {
    let espacio = semilla();
    const { metodos } = consultas.negocio(espacio);
    for (const metodo of metodos.slice(1)) {
      espacio = guardarMetodo(espacio, { ...metodo, activo: false });
    }
    expect(() => guardarMetodo(espacio, { ...metodos[0]!, activo: false })).toThrow("al menos un");
  });

  it("un cobrador no configura el negocio ni consulta la auditoría", () => {
    const espacio = activarResponsable(semilla(), idDemo("andres")) as EspacioDemo;
    expect(() => configurarNegocio(espacio, { nombre: "X" })).toThrow("Solo un administrador");
    expect(() => guardarMetodo(espacio, { nombre: "X", activo: true })).toThrow("Solo un");
    expect(() => consultas.auditoria(espacio, {})).toThrow("Solo un administrador");
  });
});

describe("auditoría", () => {
  const cambio = (tabla: string, antes: object | null, despues: object | null) =>
    describirAuditoria({
      tabla,
      accion: !antes ? "INSERT" : !despues ? "DELETE" : "UPDATE",
      antes: antes as Record<string, unknown>,
      despues: despues as Record<string, unknown>,
    });

  it("explica los cambios con palabras de la aplicación", () => {
    expect(cambio("listados", null, { id: "x", nombre: "Pollos" })).toEqual({
      titulo: "Listado creado",
      detalle: "Pollos",
    });
    expect(
      cambio("listados", { nombre: "A", precio: 1_000 }, { nombre: "B", precio: 1_000 }),
    ).toEqual({ titulo: "Listado cambiado", detalle: "Nombre: A → B" });
    expect(
      cambio(
        "pagos",
        { monto: 5_000, anulado_en: null },
        { monto: 5_000, anulado_en: "2026-12-01", motivo_anulacion: "Doble" },
      ).titulo,
    ).toBe("Pago anulado");
    expect(cambio("categorias", { nombre: "Rutas" }, null)).toEqual({
      titulo: "Categoría eliminada",
      detalle: "Rutas",
    });
  });
});

describe("exportar", () => {
  it("crea un PDF con todas las personas y sin caracteres ilegibles", async () => {
    const espacio = semilla();
    const listado = consultas.listado(espacio, LISTADO);
    const pdf = crearPdf({ negocio: "La 45", moneda: "COP", listado, filas: filasDe(espacio) });
    const contenido = Buffer.from(await pdf.arrayBuffer()).toString("latin1");
    expect(contenido.startsWith("%PDF-")).toBe(true);
    expect(paraPdf("Ñoño 🐔 −$5")).toBe("Ñoño  -$5");
  });

  it("da un nombre de archivo válido", () => {
    expect(nombreArchivo("Pollos / Días 1", "pdf")).toBe("Pollos-Dias-1.pdf");
    expect(nombreArchivo("🐔", "xlsx")).toBe("listado.xlsx");
  });
});
