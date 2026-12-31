import { guardarMetodo } from "@/modules/espacios/services/espacios";
import { datosMetodo } from "@/modules/espacios/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const PUT = ruta(async (p) =>
  guardarMetodo(await exigirContexto(p), await p.cuerpo(datosMetodo), p.id()),
);
