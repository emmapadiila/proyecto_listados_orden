import { obtenerResumen } from "@/modules/espacios/services/espacios";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) => obtenerResumen(await exigirContexto(p)));
