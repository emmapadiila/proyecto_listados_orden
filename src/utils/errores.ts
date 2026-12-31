/** Error del backend, real o simulado, con un mensaje apto para mostrar a la persona. */
export class ErrorCifra extends Error {
  constructor(
    /** Los códigos están en `docs/api.md`. */
    readonly codigo: string,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

export const mensajeDe = (error: unknown) =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

export const codigoDe = (error: unknown) =>
  error instanceof ErrorCifra ? error.codigo : undefined;
