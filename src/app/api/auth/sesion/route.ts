import { cerrarSesion, iniciarSesion, obtenerSesion } from "@/modules/sesion/services/sesion";
import { ingreso } from "@/modules/sesion/validations/esquemas";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(obtenerSesion);
export const POST = ruta(async (p) => iniciarSesion(await p.cuerpo(ingreso)));
export const DELETE = ruta(cerrarSesion);
