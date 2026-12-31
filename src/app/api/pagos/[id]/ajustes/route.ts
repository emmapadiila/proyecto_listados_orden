import { ajustarPago } from "@/modules/pagos/services/pagos";
import { datosAjuste } from "@/modules/pagos/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

/** Corrige un pago confirmado sin modificarlo. */
export const POST = ruta(
  async (p) => ajustarPago(await exigirContexto(p), p.id(), await p.cuerpo(datosAjuste), p.clave()),
  201,
);
