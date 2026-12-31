import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { comprobarLimite, consumir } from "@/server/http/limite";
import { registrarError } from "@/server/registro";
import { ocultarDatos } from "@/utils/ocultar-datos";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("límite de solicitudes", () => {
  const peticion = (ip: string, pathname = "/api/auth/sesion", method = "POST") => ({
    headers: new Headers({ "x-forwarded-for": `${ip}, 10.0.0.1` }),
    method,
    nextUrl: { pathname },
  });

  it("frena los intentos de acceso de una dirección, sin afectar a otra", () => {
    for (let i = 0; i < 20; i++) comprobarLimite(peticion("1.1.1.1"));
    expect(() => comprobarLimite(peticion("1.1.1.1"))).toThrow(/demasiadas solicitudes/);
    expect(() => comprobarLimite(peticion("2.2.2.2"))).not.toThrow();
    // Consultar o cerrar la sesión no gasta los intentos de acceso.
    expect(() => comprobarLimite(peticion("1.1.1.1", undefined, "GET"))).not.toThrow();
    expect(() => comprobarLimite(peticion("1.1.1.1", "/api/pagos", "GET"))).not.toThrow();
  });

  it("vuelve a permitir al minuto y se puede quitar en pruebas", () => {
    const inicio = 1_000_000;
    for (let i = 0; i < 20; i++) consumir("cuentas", "x", inicio);
    expect(consumir("cuentas", "x", inicio + 30_000)).toBe(30);
    expect(consumir("cuentas", "x", inicio + 60_000)).toBe(0);
    vi.stubEnv("LIMITE_SOLICITUDES", "no");
    for (let i = 0; i < 50; i++) comprobarLimite(peticion("3.3.3.3"));
  });
});

describe("registro de errores", () => {
  const PRIVADO = /ana|45\.000|45000|carlos|@/i;

  it("quita correos, nombres citados, identificadores y cifras", () => {
    for (const texto of [
      'duplicate key: Key (correo)=(ana@ejemplo.co) "Ana Ríos"',
      "No se pudo cobrar $45.000 a «Carlos»",
      "Monto 45000 de ana@ejemplo.co",
      "/pagos?q=carlos",
    ]) {
      expect(ocultarDatos(texto)).not.toMatch(PRIVADO);
    }
    expect(ocultarDatos("/listados/b0000000-0000-4000-8000-000000000001")).toBe("/listados/:id");
    expect(ocultarDatos("Cannot read properties of undefined")).toBe(
      "Cannot read properties of undefined",
    );
  });

  it("lo anota sin datos y avisa al webhook sin repetir demasiado", async () => {
    const anotado = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const enviar = vi.fn(async (_url: string, opciones: RequestInit) => {
      expect(opciones.body).not.toMatch(PRIVADO);
      return new Response();
    });
    vi.stubGlobal("fetch", enviar);
    const error = new Error('Falló "Ana" con 45.000');
    await registrarError({ origen: "api", ruta: "POST /api/pagos", error });
    expect(enviar).not.toHaveBeenCalled();
    vi.stubEnv("ERRORES_WEBHOOK_URL", "https://avisos.invalid/x");
    for (let i = 0; i < 9; i++) await registrarError({ origen: "api", error });
    expect(enviar).toHaveBeenCalledTimes(5);
    expect(String(anotado.mock.calls[0]?.[0])).not.toMatch(PRIVADO);
    expect(JSON.parse(String(anotado.mock.calls[0]?.[0]))).toMatchObject({ origen: "api" });
  });

  it("un aviso que no se puede enviar no rompe nada", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubEnv("ERRORES_WEBHOOK_URL", "https://avisos.invalid/x");
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("red")));
    await expect(registrarError({ origen: "base", error: "x" })).resolves.toBeUndefined();
  });
});
