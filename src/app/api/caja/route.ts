import { obtenerCaja } from "@/modules/movimientos/services/movimientos";
import { filtroCaja } from "@/modules/movimientos/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

export const GET = ruta(async (p) =>
  obtenerCaja(await exigirContexto(p), p.consulta(filtroCaja).desde),
);
