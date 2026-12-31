import { cambiarListado, obtenerListado } from "@/modules/listados/services/listados";
import { cambioListado } from "@/modules/listados/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) => obtenerListado(await exigirContexto(p), p.id()));
export const PATCH = ruta(async (p) =>
  cambiarListado(await exigirContexto(p), p.id(), await p.cuerpo(cambioListado)),
);
