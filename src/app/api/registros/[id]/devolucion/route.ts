import { cambiarDevolucion } from "@/modules/listados/services/registros";
import { fechaDevolucion } from "@/modules/listados/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const PUT = ruta(async (p) =>
  cambiarDevolucion(await exigirContexto(p), p.id(), (await p.cuerpo(fechaDevolucion)).fecha),
);
