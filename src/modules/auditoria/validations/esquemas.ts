import { z } from "zod";
import { SECCIONES_AUDITORIA, type SeccionAuditoria } from "@/types/api";
import { id, paginacion } from "@/validations/comunes";

export const filtroAuditoria = z.strictObject({
  seccion: z.enum(Object.keys(SECCIONES_AUDITORIA) as SeccionAuditoria[]).optional(),
  tabla: z.string().max(40).optional(),
  filaId: id.optional(),
  responsableId: id.optional(),
  ...paginacion,
});
export type FiltroAuditoria = z.infer<typeof filtroAuditoria>;
