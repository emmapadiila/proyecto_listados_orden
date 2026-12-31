import { listarMovimientos, registrarMovimiento } from "@/modules/movimientos/services/movimientos";
import { datosMovimiento, filtroMovimientos } from "@/modules/movimientos/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) =>
  listarMovimientos(await exigirContexto(p), p.consulta(filtroMovimientos)),
);
export const POST = ruta(
  async (p) =>
    registrarMovimiento(await exigirContexto(p), await p.cuerpo(datosMovimiento), p.clave()),
  201,
);
