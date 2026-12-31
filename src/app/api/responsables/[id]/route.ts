import { cambiarResponsable } from "@/modules/responsables/services/responsables";
import { cambioResponsable } from "@/modules/responsables/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const PATCH = ruta(async (p) =>
  cambiarResponsable(await exigirContexto(p), p.id(), await p.cuerpo(cambioResponsable)),
);
