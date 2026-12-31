import { editarPersona, obtenerRegistro } from "@/modules/listados/services/registros";
import { datosPersona } from "@/modules/listados/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) => obtenerRegistro(await exigirContexto(p), p.id()));
export const PUT = ruta(async (p) =>
  editarPersona(await exigirContexto(p), p.id(), await p.cuerpo(datosPersona), p.clave()),
);
