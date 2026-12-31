import { obtenerCliente } from "@/modules/clientes/services/clientes";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) => obtenerCliente(await exigirContexto(p), p.id()));
