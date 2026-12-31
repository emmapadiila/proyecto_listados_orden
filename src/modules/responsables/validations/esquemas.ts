import { z } from "zod";
import { correo, LARGO, rol, texto } from "@/validations/comunes";

const nombre = texto(LARGO.responsable, "Escribe el nombre del responsable.");

export const nuevoResponsable = z.strictObject({
  nombre,
  rol,
  /** Con correo, la persona entra al negocio al crear su cuenta. */
  correo: correo.optional(),
});
export type NuevoResponsable = z.infer<typeof nuevoResponsable>;

export const cambioResponsable = z
  .strictObject({
    nombre,
    rol,
    correo: correo.nullable(),
    activo: z.boolean(),
  })
  .partial()
  .refine((datos) => Object.keys(datos).length > 0, "Indica qué quieres cambiar.");
export type CambioResponsable = z.infer<typeof cambioResponsable>;
