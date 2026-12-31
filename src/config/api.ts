import { apiRemota } from "@/cliente/api-remota";
import { reportarError } from "@/cliente/reportar-error";
import { sesionRemota } from "@/cliente/sesion-remota";
import { apiSimulada } from "@/mocks/api-simulada";
import { sesionSimulada } from "@/mocks/sesion-simulada";
import type { CifraApi, SesionApi } from "@/types/api";

/**
 * Único punto de cambio entre los datos simulados y el backend.
 * `NEXT_PUBLIC_DATOS` se fija al compilar: hay que volver a compilar para cambiarlo.
 */
export const ES_DEMO = process.env.NEXT_PUBLIC_DATOS !== "servidor";

export const api: CifraApi = ES_DEMO ? apiSimulada : apiRemota;
export const sesion: SesionApi = ES_DEMO ? sesionSimulada : sesionRemota;

/** Qué hacer con un fallo de la interfaz. La demostración no envía nada a ningún servidor. */
export const alFallar: (error: unknown) => void = ES_DEMO
  ? (error) => console.error(error)
  : reportarError;
