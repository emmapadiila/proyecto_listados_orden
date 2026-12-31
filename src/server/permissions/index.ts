import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { ErrorApi } from "@/server/http/errores";

/**
 * Da un error claro antes de consultar. La autoridad es PostgreSQL, que repite la
 * comprobación en sus funciones y políticas.
 */
export function exigirAdministrador({ rol }: Contexto) {
  if (rol !== "Administrador") {
    throw new ErrorApi(403, "sin_permiso", "Solo un administrador puede hacer esto.");
  }
}
