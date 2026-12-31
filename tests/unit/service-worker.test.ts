import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const ORIGEN = "https://cifra.test";
type Manejador = (evento: unknown) => void;

/** Ejecuta el service worker real con una caché en memoria. */
function montar(red: (url: string) => Promise<unknown>) {
  const manejadores = new Map<string, Manejador>();
  const guardado = new Map<string, unknown>([["/sin-conexion.html", "página sin conexión"]]);
  const ruta = (peticion: { url: string } | string) =>
    typeof peticion === "string" ? peticion : new URL(peticion.url).pathname;
  const cache = {
    match: async (peticion: { url: string }) => guardado.get(ruta(peticion)),
    put: async (peticion: { url: string }, valor: unknown) => guardado.set(ruta(peticion), valor),
    keys: async () => [...guardado.keys()].map((clave) => ({ url: ORIGEN + clave })),
    delete: async (peticion: { url: string }) => guardado.delete(ruta(peticion)),
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    URL,
    Promise,
    caches: { open: async () => cache, match: cache.match },
    fetch: (peticion: { url: string }) => red(peticion.url),
    self: {
      location: { origin: ORIGEN },
      addEventListener: (tipo: string, manejador: Manejador) => manejadores.set(tipo, manejador),
    },
  });
  async function pedir(url: string, opciones: { method?: string; mode?: string } = {}) {
    let respuesta: Promise<unknown> | undefined;
    const esperas: Promise<unknown>[] = [];
    manejadores.get("fetch")!({
      request: { url: ORIGEN + url, method: "GET", mode: "cors", ...opciones },
      respondWith: (promesa: Promise<unknown>) => (respuesta = promesa),
      waitUntil: (promesa: Promise<unknown>) => esperas.push(promesa),
    });
    const resultado = respuesta && (await respuesta);
    await Promise.all(esperas);
    return { interceptada: Boolean(respuesta), resultado };
  }
  return { pedir, guardado };
}

const respuestaRed = { ok: true, type: "basic", clone: () => "copia" };

describe("service worker", () => {
  it("nunca intercepta la API ni los datos de las páginas", async () => {
    const { pedir, guardado } = montar(async () => respuestaRed);
    for (const url of ["/api/espacio", "/api/pagos?pagina=2", "/listados?_rsc=1", "/panel"]) {
      expect((await pedir(url)).interceptada).toBe(false);
    }
    expect((await pedir("/api/auth/confirmacion", { mode: "navigate" })).interceptada).toBe(false);
    expect((await pedir("/_next/static/a.js", { method: "POST" })).interceptada).toBe(false);
    expect([...guardado.keys()]).toEqual(["/sin-conexion.html"]);
  });

  it("no guarda las páginas que abre y sin red muestra la página sin conexión", async () => {
    const conRed = montar(async () => respuestaRed);
    const abierta = await conRed.pedir("/listados", { mode: "navigate" });
    expect(abierta.resultado).toBe(respuestaRed);
    expect(conRed.guardado.size).toBe(1);
    const sinRed = montar(() => Promise.reject(new TypeError("red")));
    const fallida = await sinRed.pedir("/listados", { mode: "navigate" });
    expect(fallida.resultado).toBe("página sin conexión");
  });

  it("guarda los archivos estáticos correctos, con un límite", async () => {
    const { pedir, guardado } = montar(async (url) =>
      url.endsWith("roto.js") ? { ok: false, type: "basic" } : respuestaRed,
    );
    await pedir("/_next/static/roto.js");
    expect(guardado.size).toBe(1);
    for (let i = 0; i < 160; i++) await pedir(`/_next/static/${i}.js`);
    expect(guardado.size).toBe(151);
    expect(guardado.has("/sin-conexion.html")).toBe(true);
    expect(guardado.has("/_next/static/159.js")).toBe(true);
  });
});
