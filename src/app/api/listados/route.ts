import { crearListado, listarListados } from "@/modules/listados/services/listados";
import { filtroListados, nuevoListado } from "@/modules/listados/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) =>
  listarListados(await exigirContexto(p), p.consulta(filtroListados)),
);
export const POST = ruta(
  async (p) => crearListado(await exigirContexto(p), await p.cuerpo(nuevoListado), p.clave()),
  201,
);
