import { revisarTexto } from "@/modules/listados/services/registros";
import { textoImportacion } from "@/modules/listados/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

/** Interpreta el texto pegado sin guardar nada. */
export const POST = ruta(async (p) =>
  revisarTexto(await exigirContexto(p), p.id(), (await p.cuerpo(textoImportacion)).texto),
);
