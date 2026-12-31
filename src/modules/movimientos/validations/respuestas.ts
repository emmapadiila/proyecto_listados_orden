import { z } from "zod";
import type { Caja } from "@/types/api";

const numero = z.number();

/** `buscar_movimientos` */
export const respuestaMovimientos = z.object({
  total: numero,
  filas: z.array(
    z.object({
      id: z.string(),
      tipo: z.enum(["venta", "abono", "gasto"]),
      titulo: z.string(),
      monto: numero,
      fecha: z.string(),
      listado_id: z.string().nullable(),
      registro_id: z.string().nullable(),
    }),
  ),
});

/** `resumen_caja` */
export const respuestaCaja = z.object({
  ingresos: numero,
  gastos: numero,
  dias: z.array(
    z.object({
      dia: z.string(),
      venta: numero,
      abono: numero,
      gasto: numero,
      operaciones: numero,
    }),
  ),
}) satisfies z.ZodType<Caja>;
