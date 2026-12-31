import { confirmarRecepcion, listarConfirmaciones } from "@/modules/entregas/services/entregas";
import { datosEntrega, soloPagina } from "@/modules/entregas/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) =>
  listarConfirmaciones(await exigirContexto(p), p.consulta(soloPagina)),
);
export const POST = ruta(
  async (p) => confirmarRecepcion(await exigirContexto(p), await p.cuerpo(datosEntrega), p.clave()),
  201,
);
