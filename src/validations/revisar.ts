import type { z } from "zod";

export type Revision<T> =
  | { ok: true; datos: T }
  | {
      ok: false;
      /** El primer problema, listo para mostrar. */
      mensaje: string;
      /** Un mensaje por campo. La clave es su ruta: `productos.0.monto`. */
      campos: Record<string, string>;
    };

/**
 * Única puerta de validación: la usan los formularios antes de enviar y la API al recibir.
 * Con el mismo esquema, los dos aceptan lo mismo y responden con el mismo mensaje.
 */
export function revisar<T>(esquema: z.ZodType<T>, datos: unknown): Revision<T> {
  const leido = esquema.safeParse(datos);
  if (leido.success) return { ok: true, datos: leido.data };
  const campos: Record<string, string> = {};
  for (const { path, message } of leido.error.issues) campos[path.join(".")] ??= message;
  return { ok: false, mensaje: leido.error.issues[0]?.message ?? "Revisa los datos.", campos };
}
