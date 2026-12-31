import { cambiarClave } from "@/modules/sesion/services/sesion";
import { cambioClave } from "@/modules/sesion/validations/esquemas";
import { ruta } from "@/server/http/ruta";

export const PUT = ruta(async (p) => cambiarClave((await p.cuerpo(cambioClave)).clave));
