/** Los formularios y la API revisan los datos con los mismos esquemas y dicen lo mismo. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { z } from "zod";

const servicios = vi.hoisted(() => ({
  registrarPago: vi.fn(async () => ({ pagoId: "p" })),
  ajustarPago: vi.fn(async () => ({ pagoId: "p" })),
  registrarEntrega: vi.fn(async () => ({ entregaId: "e" })),
  registrarMovimiento: vi.fn(async () => ({ id: "m" })),
  agregarPersona: vi.fn(async () => ({ registroId: "r" })),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/server/config", () => ({ configServidor: () => ({ app: new URL("http://cifra") }) }));
vi.mock("@/server/auth/contexto", () => ({ exigirContexto: async () => ({}) }));
vi.mock("@/modules/pagos/services/pagos", () => servicios);
vi.mock("@/modules/entregas/services/entregas", () => servicios);
vi.mock("@/modules/movimientos/services/movimientos", () => servicios);
vi.mock("@/modules/listados/services/registros", () => servicios);

import { POST as pagar } from "@/app/api/registros/[id]/pagos/route";
import { POST as ajustar } from "@/app/api/pagos/[id]/ajustes/route";
import { POST as entregar } from "@/app/api/entregas/route";
import { POST as mover } from "@/app/api/movimientos/route";
import { POST as agregar } from "@/app/api/listados/[id]/registros/route";
import { idDemo } from "@/mocks/id-demo";
import { datosEntregaHasta } from "@/modules/entregas/validations/esquemas";
import { datosPersona } from "@/modules/listados/validations/esquemas";
import { datosMovimiento } from "@/modules/movimientos/validations/esquemas";
import { datosAjuste, datosPago, datosPagoHasta } from "@/modules/pagos/validations/esquemas";
import { interpretarCop, MONTO_MAXIMO } from "@/utils/dinero";
import { revisar } from "@/validations/revisar";

const ID = idDemo("algo");
type Ruta = typeof pagar;

/** Envía el cuerpo al endpoint real; solo la sesión y PostgreSQL están sustituidos. */
async function enviar(ruta: Ruta, cuerpo: unknown) {
  const peticion = new NextRequest("http://cifra/api/x", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": crypto.randomUUID() },
    body: JSON.stringify(cuerpo),
  });
  const respuesta = await ruta(peticion, { params: Promise.resolve({ id: ID }) });
  const { error } = (await respuesta.json()) as {
    error?: { codigo: string; mensaje: string; campos: Record<string, string> };
  };
  return { estado: respuesta.status, error };
}

beforeEach(() => vi.clearAllMocks());

describe("un abono, escrito en el formulario y enviado a la API", () => {
  const SALDO = 50_000;
  const pago = (monto: unknown) => ({ monto, metodo: "Efectivo", receptorId: ID });
  const enFormulario = (escrito: string) =>
    revisar(datosPagoHasta(SALDO), pago(interpretarCop(escrito)));

  it.each([
    ["negativo", "-5000", "El monto debe ser mayor a cero."],
    ["cero", "0", "El monto debe ser mayor a cero."],
    ["con decimales", "1500,50", "Usa pesos enteros, sin decimales."],
    ["vacío", "", "Escribe un monto."],
    ["solo espacios", "   ", "Escribe un monto."],
    ["texto", "cinco mil", "Escribe un monto válido en pesos."],
    ["desmedido", "9".repeat(13), "El monto es demasiado alto."],
  ])("%s: se rechaza en los dos lados con el mismo mensaje", async (_, escrito, mensaje) => {
    expect(enFormulario(escrito)).toMatchObject({ ok: false, mensaje, campos: { monto: mensaje } });

    // La misma cifra directa a la API, como la enviaría alguien que se salta el formulario.
    const valor = interpretarCop(escrito);
    const cuerpo = pago(Number.isNaN(valor) ? escrito : valor);
    expect(await enviar(pagar, cuerpo)).toEqual({
      estado: 400,
      error: { codigo: "datos_invalidos", mensaje, campos: { monto: mensaje } },
    });
    expect(servicios.registrarPago).not.toHaveBeenCalled();
  });

  it("mayor al saldo: el formulario avisa y la API lo deja en manos de PostgreSQL", async () => {
    expect(enFormulario("50.001")).toMatchObject({
      ok: false,
      mensaje: "El abono supera el saldo pendiente de $50.000.",
    });
    // Aunque falte algo más, lo primero que se explica es el monto.
    const incompleto = { monto: 50_001, metodo: undefined, receptorId: ID };
    expect(revisar(datosPagoHasta(SALDO), incompleto)).toMatchObject({
      mensaje: "El abono supera el saldo pendiente de $50.000.",
    });
    // La API no conoce el saldo sin leerlo, y leerlo antes de cobrar abriría una carrera.
    // El rechazo de PostgreSQL se prueba en tests/integration y en tests/api.
    expect((await enviar(pagar, pago(50_001))).estado).toBe(201);
  });

  it("válido: lo que aprueba el formulario es lo que recibe el servicio", async () => {
    for (const escrito of ["$ 20.000", "20000", "50.000"]) {
      const revision = enFormulario(escrito);
      if (!revision.ok) throw new Error(revision.mensaje);
      expect((await enviar(pagar, revision.datos)).estado).toBe(201);
      expect(servicios.registrarPago).toHaveBeenLastCalledWith(
        {},
        ID,
        revision.datos,
        expect.any(String),
      );
    }
  });

  it("omitir el monto no cobra todo: hay que pedirlo con null", async () => {
    expect((await enviar(pagar, { metodo: "Efectivo", receptorId: ID })).estado).toBe(400);
    expect((await enviar(pagar, { ...pago(null), saldo: SALDO })).estado).toBe(201);
  });

  it("cobrar todo exige decir qué saldo se autorizó, en los dos lados", async () => {
    const mensaje = "Indica el saldo que vas a cobrar.";
    expect(revisar(datosPagoHasta(SALDO), pago(null))).toMatchObject({ ok: false, mensaje });
    expect((await enviar(pagar, pago(null))).error?.mensaje).toBe(mensaje);
    expect(revisar(datosPagoHasta(SALDO), { ...pago(null), saldo: SALDO }).ok).toBe(true);
  });

  it("la API no acepta campos que no conoce", async () => {
    const { estado, error } = await enviar(pagar, { ...pago(1_000), registradoPor: ID });
    expect(estado).toBe(400);
    expect(error?.mensaje).toBe("Hay datos que no corresponden.");
  });
});

describe("el resto de operaciones con dinero responden igual en los dos lados", () => {
  const producto = { concepto: "Pollo", monto: 1_000 };
  it.each<[string, Ruta, z.ZodType, unknown]>([
    ["ajuste sin efecto", ajustar, datosAjuste, { tipo: "pago", monto: 0, motivo: "x" }],
    ["ajuste sin motivo", ajustar, datosAjuste, { tipo: "pago", monto: -1, motivo: " " }],
    ["entrega que suma", ajustar, datosAjuste, { tipo: "recepcion", monto: 5, motivo: "x" }],
    ["entrega negativa", entregar, datosEntregaHasta(10), { cobradorId: ID, monto: -1 }],
    ["entrega sin personas", entregar, datosEntregaHasta(10), { registroIds: [], monto: null }],
    ["gasto sin concepto", mover, datosMovimiento, { tipo: "gasto", titulo: "", monto: 1 }],
    ["gasto en cero", mover, datosMovimiento, { tipo: "gasto", titulo: "Hielo", monto: 0 }],
    ["persona sin nombre", agregar, datosPersona, { nombre: " ", productos: [producto] }],
    ["persona sin productos", agregar, datosPersona, { nombre: "Ana", productos: [] }],
    [
      "segundo producto en cero",
      agregar,
      datosPersona,
      { nombre: "Ana", productos: [producto, { concepto: "Alas", monto: 0 }] },
    ],
    ["pago sin método", pagar, datosPago, { monto: 1, metodo: "", receptorId: ID }],
  ])("%s", async (_, ruta, esquema, datos) => {
    const revision = revisar(esquema, datos);
    if (revision.ok) throw new Error("El formulario lo aceptaría.");
    // Nunca se muestra el texto técnico en inglés de Zod.
    expect(revision.mensaje).not.toMatch(/invalid|expected|required/i);
    const { estado, error } = await enviar(ruta, datos);
    expect(estado).toBe(400);
    expect(error).toMatchObject({ mensaje: revision.mensaje, campos: revision.campos });
  });
});

describe("no hay dos versiones de una regla", () => {
  const leer = (carpeta: string, nombre: RegExp) =>
    readdirSync(carpeta, { recursive: true, encoding: "utf8" })
      .filter((archivo) => nombre.test(archivo))
      .map((archivo) => ({ archivo, codigo: readFileSync(join(carpeta, archivo), "utf8") }));
  const rutas = leer("src/app/api", /route\.ts$/);
  const formularios = leer("src/modules", /components.*\.tsx$/)
    .map(({ codigo }) => codigo)
    .join("\n");

  it("cada esquema que recibe la API lo usa también un formulario", () => {
    const enviados = new Set(
      rutas.flatMap(({ codigo }) => [...codigo.matchAll(/\.cuerpo\((\w+)\)/g)].map((m) => m[1]!)),
    );
    // Sin campos escritos por la persona: no hay formulario que revisar.
    for (const interno of ["reporte", "consultaDinero", "fechaDevolucion", "cambioResponsable"]) {
      expect(enviados.delete(interno), interno).toBe(true);
    }
    expect(enviados.size).toBeGreaterThan(15);
    for (const esquema of enviados) {
      expect(formularios, esquema).toMatch(new RegExp(`\\b${esquema}(Hasta)?\\b`));
    }
  });

  it("ni los formularios ni los endpoints declaran esquemas propios", () => {
    expect(formularios).not.toMatch(/\bz\.(object|strictObject|string|number)\(/);
    for (const { archivo, codigo } of rutas) {
      // El reporte automático de errores del navegador no tiene formulario.
      if (archivo.startsWith("errores")) continue;
      expect(codigo, archivo).not.toMatch(/from "zod"/);
    }
  });
});

describe("dinero escrito a mano", () => {
  it.each([
    ["$ 1.250.000", 1_250_000],
    ["15000", 15_000],
    ["15,000", 15_000],
    ["-15.000", -15_000],
    ["1500,5", 1500.5],
    ["", undefined],
    ["abc", Number.NaN],
    ["10e3", Number.NaN],
    ["1.2.3", Number.NaN],
  ])("«%s»", (escrito, esperado) => expect(interpretarCop(escrito)).toEqual(esperado));

  it("acepta el máximo exacto y ni un peso más", () => {
    const pago = (monto: number) => ({ monto, metodo: "Efectivo", receptorId: ID });
    expect(revisar(datosPago, pago(MONTO_MAXIMO)).ok).toBe(true);
    expect(revisar(datosPago, pago(MONTO_MAXIMO + 1)).ok).toBe(false);
  });
});
