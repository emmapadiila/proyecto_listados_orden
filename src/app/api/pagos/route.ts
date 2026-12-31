import { listarPagos } from "@/modules/pagos/services/pagos";
import { filtroPagos } from "@/modules/pagos/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) => listarPagos(await exigirContexto(p), p.consulta(filtroPagos)));
