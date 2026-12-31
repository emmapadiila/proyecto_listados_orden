import { z } from "zod";
import { paginacion } from "@/validations/comunes";

export const filtroPrestamos = z.strictObject({
  estado: z.enum(["pendientes", "vencidos", "pagados"]).optional(),
  ...paginacion,
});
export type FiltroPrestamos = z.infer<typeof filtroPrestamos>;
