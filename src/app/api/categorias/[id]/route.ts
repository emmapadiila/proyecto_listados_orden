import { eliminarCategoria, renombrarCategoria } from "@/modules/listados/services/listados";
import { datosCategoria } from "@/modules/listados/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const PATCH = ruta(async (p) =>
  renombrarCategoria(await exigirContexto(p), p.id(), (await p.cuerpo(datosCategoria)).nombre),
);
export const DELETE = ruta(async (p) => eliminarCategoria(await exigirContexto(p), p.id()));
