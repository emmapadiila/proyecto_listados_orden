import { duplicarListado } from "@/modules/listados/services/listados";
import { datosDuplicado } from "@/modules/listados/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const POST = ruta(
  async (p) =>
    duplicarListado(await exigirContexto(p), p.id(), await p.cuerpo(datosDuplicado), p.clave()),
  201,
);
