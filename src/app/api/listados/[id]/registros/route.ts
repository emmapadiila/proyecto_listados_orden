import { listarPersonas } from "@/modules/listados/services/listados";
import { agregarPersona } from "@/modules/listados/services/registros";
import { datosPersona, filtroRegistros } from "@/modules/listados/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) =>
  listarPersonas(await exigirContexto(p), p.id(), p.consulta(filtroRegistros)),
);
export const POST = ruta(
  async (p) =>
    agregarPersona(await exigirContexto(p), p.id(), await p.cuerpo(datosPersona), p.clave()),
  201,
);
