import { z } from "zod";
import { CLAVE_MINIMA, correo, LARGO } from "@/validations/comunes";

const claveNueva = z
  .string("Escribe una contraseña.")
  .min(CLAVE_MINIMA, `Usa al menos ${CLAVE_MINIMA} caracteres.`)
  .max(LARGO.clave, `Usa ${LARGO.clave} caracteres como máximo.`);

export const registro = z.strictObject({ correo, clave: claveNueva });
export const ingreso = z.strictObject({
  correo,
  clave: z
    .string("Escribe tu contraseña.")
    .min(1, "Escribe tu contraseña.")
    .max(200, "El correo o la contraseña no son correctos."),
});
export type Credenciales = z.infer<typeof ingreso>;
export const recuperacion = z.strictObject({ correo });
export const cambioClave = z.strictObject({ clave: claveNueva });

export const confirmacion = z.object({
  code: z.string().max(500).optional(),
  token_hash: z.string().max(500).optional(),
  type: z.enum(["signup", "email", "recovery", "invite", "magiclink", "email_change"]).optional(),
  siguiente: z.string().max(500).default("/"),
});
export type Confirmacion = z.infer<typeof confirmacion>;
