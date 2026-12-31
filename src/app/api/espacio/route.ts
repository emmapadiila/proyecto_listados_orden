import { configurarNegocio, obtenerNegocio } from "@/modules/espacios/services/espacios";
import { cambioEspacio } from "@/modules/espacios/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

/** Lo necesario para abrir la aplicación: preferencias, responsables, categorías y métodos. */
export const GET = ruta(async (p) => obtenerNegocio(await exigirContexto(p)));
export const PATCH = ruta(async (p) =>
  configurarNegocio(await exigirContexto(p), await p.cuerpo(cambioEspacio)),
);
