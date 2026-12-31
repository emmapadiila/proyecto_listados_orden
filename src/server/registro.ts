import "server-only";
import { after } from "next/server";
import { ocultarDatos } from "@/utils/ocultar-datos";
import { consumir } from "./http/limite";

export interface Incidente {
  /** Dónde ocurrió: `api`, `base`, `pagina` o `navegador`. */
  origen: "api" | "base" | "pagina" | "navegador";
  ruta?: string;
  codigo?: string;
  error: unknown;
}

/**
 * Anota un error en una línea JSON, que Vercel permite buscar y vigilar. Si existe
 * `ERRORES_WEBHOOK_URL`, también avisa ahí. Nunca incluye nombres, correos ni importes.
 */
export async function registrarError({ origen, ruta, codigo, error }: Incidente): Promise<void> {
  const esError = error instanceof Error;
  const incidente = {
    nivel: "error",
    origen,
    ruta: ruta && ocultarDatos(ruta),
    codigo,
    tipo: esError ? error.name : typeof error,
    mensaje: ocultarDatos(esError ? error.message : String(error)),
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7),
  };
  // La traza solo nombra archivos y funciones. Su primera línea repite el mensaje sin limpiar.
  const traza = esError ? error.stack?.split("\n").filter((linea) => /^\s+at /.test(linea)) : [];
  console.error(JSON.stringify({ ...incidente, traza: traza?.slice(0, 8) }));

  const destino = process.env.ERRORES_WEBHOOK_URL;
  // El mismo fallo repetido no llena el canal de avisos.
  if (!destino || consumir("avisos", `${origen}:${incidente.mensaje}`)) return;
  const texto = `Cifra · error en ${origen} ${incidente.ruta ?? ""}\n${codigo ?? incidente.tipo}: ${incidente.mensaje}`;
  const envio = fetch(destino, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // Slack lee `text` y Discord, `content`.
    body: JSON.stringify({ text: texto, content: texto }),
    signal: AbortSignal.timeout(5_000),
  }).then(
    () => undefined,
    () => console.error("No se pudo enviar el aviso de error."),
  );
  try {
    // La persona no espera el aviso, y la función no se detiene antes de enviarlo.
    after(envio);
  } catch {
    // Fuera de una solicitud se espera aquí.
    await envio;
  }
}
