import { consultarDinero } from "@/modules/entregas/services/entregas";
import { consultaDinero } from "@/modules/entregas/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

/** No cambia nada. Es POST porque mil identificadores no caben en una dirección. */
export const POST = ruta(async (p) =>
  consultarDinero(await exigirContexto(p), await p.cuerpo(consultaDinero)),
);
