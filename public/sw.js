/**
 * Service worker de Cifra. Solo guarda archivos que son iguales para todo el mundo:
 * el código, los estilos, las fuentes, los iconos y la página sin conexión.
 *
 * Nunca guarda páginas ni respuestas de /api: contienen o cargan información financiera.
 * Lo que no está en esta lista ni siquiera pasa por aquí.
 */
const CACHE = "cifra-estaticos-v1";
const SIN_CONEXION = "/sin-conexion.html";
const ESTATICOS = ["/_next/static/", "/icons/"];
const MAXIMO = 150;

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([SIN_CONEXION, "/icons/cifra.svg"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nombres) =>
        Promise.all(
          nombres
            .filter((nombre) => nombre.startsWith("cifra-") && nombre !== CACHE)
            .map((nombre) => caches.delete(nombre)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (ESTATICOS.some((base) => url.pathname.startsWith(base))) {
    evento.respondWith(estatico(evento));
  } else if (request.mode === "navigate" && !url.pathname.startsWith("/api/")) {
    evento.respondWith(fetch(request).catch(() => caches.match(SIN_CONEXION)));
  }
});

async function estatico(evento) {
  const cache = await caches.open(CACHE);
  const guardado = await cache.match(evento.request);
  if (guardado) return guardado;
  const respuesta = await fetch(evento.request);
  if (respuesta.ok && respuesta.type === "basic") {
    evento.waitUntil(guardar(cache, evento.request, respuesta.clone()));
  }
  return respuesta;
}

async function guardar(cache, peticion, respuesta) {
  await cache.put(peticion, respuesta);
  // Cada versión publicada trae archivos con otro nombre: se descartan los más antiguos.
  const claves = (await cache.keys()).filter(({ url }) => !url.endsWith(SIN_CONEXION));
  await Promise.all(claves.slice(0, -MAXIMO).map((clave) => cache.delete(clave)));
}
