import { listarEntregas, registrarEntrega } from "@/modules/entregas/services/entregas";
import { datosEntrega, filtroEntregas } from "@/modules/entregas/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) =>
  listarEntregas(await exigirContexto(p), p.consulta(filtroEntregas)),
);
export const POST = ruta(
  async (p) => registrarEntrega(await exigirContexto(p), await p.cuerpo(datosEntrega), p.clave()),
  201,
);
