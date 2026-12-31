import { guardarMetodo } from "@/modules/espacios/services/espacios";
import { datosMetodo } from "@/modules/espacios/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

/** Sin clave: el nombre es único, así que repetirla no puede duplicar. */
export const POST = ruta(
  async (p) => guardarMetodo(await exigirContexto(p), await p.cuerpo(datosMetodo)),
  201,
);
