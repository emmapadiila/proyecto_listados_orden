import { crearEspacio } from "@/modules/espacios/services/espacios";
import { nuevoEspacio } from "@/modules/espacios/validations/esquemas";
import { exigirUsuario } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const POST = ruta(
  async (p) => crearEspacio(await exigirUsuario(), await p.cuerpo(nuevoEspacio), p.clave()),
  201,
);
