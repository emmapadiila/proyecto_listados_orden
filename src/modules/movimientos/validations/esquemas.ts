import { z } from "zod";
import { busqueda, fechaDia, LARGO, monto, paginacion, texto } from "@/validations/comunes";

export const datosMovimiento = z.strictObject({
  /** `abono` es un ingreso ajeno a los listados. */
  tipo: z.enum(["gasto", "abono"], "Selecciona gasto o ingreso."),
  monto,
  titulo: texto(LARGO.concepto, "Escribe un concepto para el movimiento."),
});
export type DatosMovimiento = z.infer<typeof datosMovimiento>;

export const filtroMovimientos = z.strictObject({
  /** Concepto, persona o listado, o el monto exacto. */
  q: busqueda,
  tipo: z.enum(["venta", "abono", "gasto"]).optional(),
  orden: z.enum(["fecha", "monto"]).default("fecha"),
  /** Días completos, en hora de Colombia. */
  desde: fechaDia.optional(),
  hasta: fechaDia.optional(),
  ...paginacion,
});
export const filtroCaja = z.strictObject({ desde: fechaDia });
export type FiltroMovimientos = z.infer<typeof filtroMovimientos>;
