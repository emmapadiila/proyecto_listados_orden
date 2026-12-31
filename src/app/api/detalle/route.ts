import { obtenerDetalle } from "@/modules/espacios/services/espacios";
import { filtroDetalle } from "@/modules/espacios/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

/** Un registro (`registroId`) o todos los de una persona (`clienteId`), con su historial. */
export const GET = ruta(async (p) =>
  obtenerDetalle(await exigirContexto(p), p.consulta(filtroDetalle)),
);
