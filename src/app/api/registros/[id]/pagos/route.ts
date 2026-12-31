import { registrarPago } from "@/modules/pagos/services/pagos";
import { datosPago } from "@/modules/pagos/validations/esquemas";
import { exigirContexto } from "@/server/auth/contexto";
import { ruta } from "@/server/http/ruta";

/** Pago completo (`monto: null`) o abono. */
export const POST = ruta(
  async (p) => registrarPago(await exigirContexto(p), p.id(), await p.cuerpo(datosPago), p.clave()),
  201,
);
