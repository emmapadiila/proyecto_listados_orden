import { listarCobradores } from "@/modules/entregas/services/entregas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) => listarCobradores(await exigirContexto(p)));
