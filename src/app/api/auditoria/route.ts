import { listarAuditoria } from "@/modules/auditoria/services/auditoria";
import { filtroAuditoria } from "@/modules/auditoria/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) =>
  listarAuditoria(await exigirContexto(p), p.consulta(filtroAuditoria)),
);
