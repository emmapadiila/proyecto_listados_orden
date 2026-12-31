import { obtenerPago } from "@/modules/pagos/services/pagos";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) => obtenerPago(await exigirContexto(p), p.id()));
