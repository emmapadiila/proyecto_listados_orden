import { ocultarDatos } from "@/utils/ocultar-datos";

/** Un fallo que se repite no debe convertirse en una avalancha de solicitudes. */
const MAXIMO_POR_PAGINA = 5;
const enviados = new Set<string>();

/** Avisa al servidor de un fallo de la interfaz, sin datos de personas ni importes. */
export function reportarError(error: unknown) {
  const esError = error instanceof Error;
  const mensaje = ocultarDatos(esError ? error.message : String(error)) || "Sin mensaje";
  if (enviados.has(mensaje) || enviados.size >= MAXIMO_POR_PAGINA) return;
  enviados.add(mensaje);
  const digest = esError && "digest" in error ? String(error.digest).slice(0, 80) : undefined;
  void fetch("/api/errores", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({
      tipo: (esError ? error.name : typeof error).slice(0, 80),
      mensaje,
      ruta: ocultarDatos(window.location.pathname).slice(0, 200),
      digest,
    }),
  }).catch(() => undefined);
}
