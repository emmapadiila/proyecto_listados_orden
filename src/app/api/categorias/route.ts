import { crearCategoria, listarCategorias } from "@/modules/listados/services/listados";
import { datosCategoria } from "@/modules/listados/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) => listarCategorias(await exigirContexto(p)));
/** Sin clave: el nombre es único, así que repetirla no puede duplicar. */
export const POST = ruta(
  async (p) => crearCategoria(await exigirContexto(p), (await p.cuerpo(datosCategoria)).nombre),
  201,
);
