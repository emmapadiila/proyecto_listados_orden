import { registrarCuenta } from "@/modules/sesion/services/sesion";
import { registro } from "@/modules/sesion/validations/esquemas";
import { ruta } from "@/server/http/ruta";

export const POST = ruta(async (p) => registrarCuenta(await p.cuerpo(registro)), 202);
