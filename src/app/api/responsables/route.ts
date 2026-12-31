import { crearResponsable, listarResponsables } from "@/modules/responsables/services/responsables";
import { nuevoResponsable } from "@/modules/responsables/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) => listarResponsables(await exigirContexto(p)));
export const POST = ruta(
  async (p) =>
    crearResponsable(await exigirContexto(p), await p.cuerpo(nuevoResponsable), p.clave()),
  201,
);
