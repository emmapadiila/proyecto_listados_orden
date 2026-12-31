import type { Instrumentation } from "next";

/** Errores al generar páginas o en el proxy. Los de la API se registran en `server/http`. */
export const onRequestError: Instrumentation.onRequestError = async (
  error,
  _peticion,
  contexto,
) => {
  const { registrarError } = await import("@/server/registro");
  await registrarError({ origen: "pagina", ruta: contexto.routePath, error });
};
