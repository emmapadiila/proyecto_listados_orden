import { listarTraslados } from "@/modules/entregas/services/entregas";
import { soloPagina } from "@/modules/entregas/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) =>
  listarTraslados(await exigirContexto(p), p.consulta(soloPagina)),
);
