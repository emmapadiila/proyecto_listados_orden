import "server-only";
import { registrarError } from "@/server/registro";

/** Error con un mensaje apto para mostrar a la persona. */
export class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string,
    mensaje: string,
    readonly campos?: Record<string, string>,
    readonly cabeceras?: Record<string, string>,
  ) {
    super(mensaje);
  }
}

export const noEncontrado = () =>
  new ErrorApi(404, "no_encontrado", "No existe o no tienes acceso.");
export const sinSesion = () => new ErrorApi(401, "sin_sesion", "Inicia sesión para continuar.");

interface ErrorBase {
  code?: string;
  message: string;
}

/** [estado HTTP, código de la API, mensaje si el de PostgreSQL no está pensado para personas] */
const CODIGOS: Record<string, [number, string, string]> = {
  "22023": [400, "datos_invalidos", "Revisa los datos."],
  "22P02": [400, "datos_invalidos", "Revisa los datos."],
  "23502": [400, "datos_invalidos", "Faltan datos."],
  "42501": [403, "sin_permiso", "No tienes permiso para hacer esto."],
  P0002: [404, "no_encontrado", "No existe o no tienes acceso."],
  "23503": [409, "conflicto", "Un dato relacionado ya no está disponible."],
  "23505": [409, "duplicado", "Ya existe un dato igual."],
  CF409: [409, "saldo_cambiado", "El saldo cambió. Revísalo y confirma de nuevo."],
  "23514": [422, "regla_incumplida", "Los datos no cumplen las reglas."],
  "40001": [503, "reintentar", "Hay muchos cambios a la vez. Inténtalo de nuevo."],
  "40P01": [503, "reintentar", "Hay muchos cambios a la vez. Inténtalo de nuevo."],
  "57014": [503, "reintentar", "La operación tardó demasiado. Inténtalo de nuevo."],
  PGRST301: [401, "sin_sesion", "Inicia sesión para continuar."],
  PGRST303: [401, "sin_sesion", "Inicia sesión para continuar."],
};

// Mensajes propios de PostgreSQL: describen tablas y restricciones, así que no se muestran.
const INTERNO = /violates|permission denied|invalid input|out of range|null value/i;

export function traducirErrorBase(error: ErrorBase): ErrorApi {
  const conocido = CODIGOS[error.code ?? ""];
  if (conocido) {
    const [estado, codigo, generico] = conocido;
    return new ErrorApi(estado, codigo, INTERNO.test(error.message) ? generico : error.message);
  }
  void registrarError({ origen: "base", codigo: error.code, error: new Error(error.message) });
  return new ErrorApi(500, "error_interno", "No se pudo completar la operación.");
}
