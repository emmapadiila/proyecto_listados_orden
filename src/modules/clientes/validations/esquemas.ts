import { z } from "zod";
import { busqueda, paginacion } from "@/validations/comunes";

export const filtroClientes = z.strictObject({
  q: busqueda,
  conDeuda: z.enum(["si", "no"]).optional(),
  /** `deuda`: primero quien más debe. */
  orden: z.enum(["nombre", "deuda"]).default("nombre"),
  ...paginacion,
});
export type FiltroClientes = z.infer<typeof filtroClientes>;
