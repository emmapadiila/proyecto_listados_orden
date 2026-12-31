import { archivarListado } from "@/modules/listados/services/listados";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

/** PUT archiva y DELETE restaura. */
export const PUT = ruta(async (p) => archivarListado(await exigirContexto(p), p.id(), true));
export const DELETE = ruta(async (p) => archivarListado(await exigirContexto(p), p.id(), false));
