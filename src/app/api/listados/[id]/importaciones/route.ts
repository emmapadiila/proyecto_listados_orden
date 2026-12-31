import { importarPersonas } from "@/modules/listados/services/registros";
import { datosImportacion } from "@/modules/listados/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const POST = ruta(
  async (p) =>
    importarPersonas(await exigirContexto(p), p.id(), await p.cuerpo(datosImportacion), p.clave()),
  201,
);
