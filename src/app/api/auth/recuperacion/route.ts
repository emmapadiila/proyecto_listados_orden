import { pedirRecuperacion } from "@/modules/sesion/services/sesion";
import { recuperacion } from "@/modules/sesion/validations/esquemas";
import { ruta } from "@/server/http/ruta";

export const POST = ruta(
  async (p) => pedirRecuperacion((await p.cuerpo(recuperacion)).correo),
  202,
);
