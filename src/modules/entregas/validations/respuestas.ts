import { z } from "zod";
import type { Traslado } from "@/types/api";

const traslado = z.object({
  id: z.string(),
  confirmada: z.boolean(),
  fecha: z.string(),
  autorId: z.string(),
  monto: z.number(),
  pagos: z.number(),
  anulable: z.boolean(),
}) satisfies z.ZodType<Traslado>;

/** `historial_traslados` */
export const respuestaTraslados = z.object({ total: z.number(), filas: z.array(traslado) });
