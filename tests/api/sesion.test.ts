import { describe, expect, inject, it } from "vitest";
import { CLAVE, correoNuevo, enlaceDelCorreo, Navegador } from "./cliente";

/** Abre el enlace de Supabase y devuelve la ruta de la aplicación a la que lleva. */
async function abrirEnlace(enlace: string) {
  const { app } = inject("entorno");
  const destino = (await fetch(enlace, { redirect: "manual" })).headers.get("location") ?? "";
  expect(destino.startsWith(`${app}/api/auth/confirmacion?`), destino).toBe(true);
  return destino;
}

describe("cuentas", () => {
  it("registro, confirmación por correo, cierre, recuperación y cambio de contraseña", async () => {
    const { app } = inject("entorno");
    const correo = correoNuevo("Registro");
    const persona = new Navegador();
    const datos = { correo, clave: CLAVE };

    expect((await persona.pedir("POST", "/api/auth/registro", datos)).estado).toBe(202);
    const antes = await persona.pedir("POST", "/api/auth/sesion", datos);
    expect([antes.estado, antes.error?.codigo]).toEqual([403, "correo_sin_confirmar"]);

    // El enlace es válido, pero alguien cambió a dónde lleva: solo se admite la aplicación.
    const enlace = new URL(await abrirEnlace(await enlaceDelCorreo(correo, /confirm/i)));
    enlace.searchParams.set("siguiente", "//ejemplo.invalid/robo");
    const vuelta = await persona.pedir("GET", enlace.href);
    expect([vuelta.estado, vuelta.cabeceras.get("location")]).toEqual([303, `${app}/`]);
    expect(await persona.ok("GET", "/api/auth/sesion")).toMatchObject({
      usuario: { correo: correo.toLowerCase() },
      espacios: [],
    });
    const sinEspacio = await persona.pedir("GET", "/api/listados");
    expect([sinEspacio.estado, sinEspacio.error?.codigo]).toEqual([403, "sin_espacio"]);

    // Registrarse con un correo existente responde igual: no revela que ya hay una cuenta.
    expect((await new Navegador().pedir("POST", "/api/auth/registro", datos)).estado).toBe(202);

    expect((await persona.pedir("DELETE", "/api/auth/sesion")).estado).toBe(204);
    expect(persona.cookies.size).toBe(0);
    expect((await persona.pedir("GET", "/api/auth/sesion")).estado).toBe(401);

    await persona.ok("POST", "/api/auth/recuperacion", { correo });
    const recuperacion = await persona.pedir(
      "GET",
      await abrirEnlace(await enlaceDelCorreo(correo, /reset|recover/i)),
    );
    expect(recuperacion.cabeceras.get("location")).toBe(`${app}/nueva-clave`);
    const cambio = await persona.pedir("PUT", "/api/auth/clave", { clave: "otra-clave-22" });
    expect(cambio.estado, JSON.stringify(cambio.error)).toBe(204);
    expect((await new Navegador().pedir("POST", "/api/auth/sesion", datos)).estado).toBe(401);
    await new Navegador().ok("POST", "/api/auth/sesion", { correo, clave: "otra-clave-22" });
  });

  it("no distingue un correo inexistente y rechaza enlaces falsos", async () => {
    const { app } = inject("entorno");
    const nadie = new Navegador();
    const { estado, error } = await nadie.pedir("POST", "/api/auth/sesion", {
      correo: correoNuevo("nadie"),
      clave: CLAVE,
    });
    expect([estado, error?.codigo]).toEqual([401, "credenciales_invalidas"]);
    for (const consulta of ["", "?code=falso", "?token_hash=falso&type=signup"]) {
      const { cabeceras } = await nadie.pedir(
        "GET",
        `/api/auth/confirmacion${consulta}${consulta ? "&" : "?"}siguiente=https://ejemplo.invalid`,
      );
      expect(cabeceras.get("location")).toBe(`${app}/ingresar?error=enlace`);
    }
  });
});
