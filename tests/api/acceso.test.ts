import { beforeAll, describe, expect, it } from "vitest";
import { CLAVE, correoNuevo, crearCuenta, entrar, Navegador } from "./cliente";

/** Sesiones manipuladas, vencidas o copiadas, y páginas protegidas. */

interface Guardada {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}
const base64 = (texto: string) => Buffer.from(texto).toString("base64url");
const leerSesion = ({ cookies }: Navegador): Guardada =>
  JSON.parse(Buffer.from([...cookies.values()].join("").slice(7), "base64url").toString());

/** Otro navegador con la misma cookie, cambiada o no. */
function copiar(original: Navegador, cambios: Partial<Guardada> = {}) {
  const copia = new Navegador();
  const [nombre = ""] = original.cookies.keys();
  const sesion = JSON.stringify({ ...leerSesion(original), ...cambios });
  copia.cookies.set(nombre.replace(/\.\d+$/, ""), `base64-${base64(sesion)}`);
  return copia;
}
const estado = async (quien: Navegador) => (await quien.pedir("GET", "/api/auth/sesion")).estado;
const pagina = async (quien: Navegador, ruta = "/pagos") => {
  const respuesta = await quien.pedir("GET", ruta);
  return [respuesta.estado, respuesta.cabeceras.get("location")];
};

let correo: string;
let persona: Navegador;
const haciaIngresar = [307, "/ingresar?volver=%2Fpagos"];

beforeAll(async () => {
  correo = correoNuevo("Acceso");
  await crearCuenta(correo);
  persona = await entrar(correo);
});

describe("sesiones", () => {
  it("las páginas llevan a entrar a quien no tiene sesión, y dejan pasar a quien sí", async () => {
    expect(await pagina(new Navegador())).toEqual(haciaIngresar);
    expect(await pagina(persona)).toEqual([200, null]);
    for (const ruta of ["/configuracion", "/auditoria", "/entregas", "/listados/x", "/panel"]) {
      expect((await pagina(new Navegador(), ruta))[0], ruta).toBe(307);
    }
    for (const ruta of ["/ingresar", "/registro", "/recuperar"]) {
      expect((await pagina(new Navegador(), ruta))[0], ruta).toBe(200);
    }
  });

  it("un token modificado no sirve", async () => {
    const [cabecera = "", datos = "", firma = ""] = leerSesion(persona).access_token.split(".");
    const contenido = JSON.parse(Buffer.from(datos, "base64url").toString());
    const con = (cambios: object) => base64(JSON.stringify({ ...contenido, ...cambios }));
    const falsos = {
      "otra persona": [cabecera, con({ sub: crypto.randomUUID() }), firma],
      "más permisos": [cabecera, con({ role: "service_role" }), firma],
      "más duración": [cabecera, con({ exp: contenido.exp + 1e6 }), firma],
      "sin firma": [base64('{"alg":"none","typ":"JWT"}'), datos, ""],
      "firma ajena": [cabecera, datos, `${firma.slice(0, -4)}AAAA`],
    };
    for (const [caso, partes] of Object.entries(falsos)) {
      const falso = copiar(persona, { access_token: partes.join(".") });
      expect(await estado(falso), caso).toBe(401);
      expect(await pagina(falso), caso).toEqual(haciaIngresar);
    }
  });

  it("una sesión vencida se renueva sola, también con varias solicitudes a la vez", async () => {
    const vencida = copiar(persona, { expires_at: 1 });
    // Como el navegador: todas salen con la misma cookie vencida.
    const mismas = Array.from({ length: 8 }, () => copiar(persona, { expires_at: 1 }));
    expect(await Promise.all(mismas.map(estado))).toEqual(mismas.map(() => 200));
    expect(await pagina(vencida)).toEqual([200, null]);
    expect(leerSesion(vencida).expires_at).toBeGreaterThan(Date.now() / 1000);
    expect(await estado(vencida)).toBe(200);
  });

  it("sin poder renovarse, sale y borra la cookie", async () => {
    const muerta = copiar(persona, { expires_at: 1, refresh_token: "falso" });
    expect(await pagina(muerta)).toEqual(haciaIngresar);
    expect(muerta.cookies.size).toBe(0);
  });

  it("cerrar sesión impide renovar una copia de la cookie, sin cerrar otros dispositivos", async () => {
    const [uno, otro] = await Promise.all([entrar(correo), entrar(correo)]);
    const copia = copiar(uno, { expires_at: 1 });
    await uno.ok("DELETE", "/api/auth/sesion");
    expect(await estado(uno)).toBe(401);
    expect(await estado(copia)).toBe(401);
    expect(await estado(otro)).toBe(200);
  });

  it("cambiar la contraseña impide renovar las demás sesiones", async () => {
    const cuenta = correoNuevo("Clave");
    await crearCuenta(cuenta);
    const [quien, otro] = await Promise.all([entrar(cuenta), entrar(cuenta)]);
    await quien.ok("PUT", "/api/auth/clave", { clave: `${CLAVE}-nueva` });
    expect(await estado(quien)).toBe(200);
    expect(await estado(copiar(otro, { expires_at: 1 }))).toBe(401);
  });
});
