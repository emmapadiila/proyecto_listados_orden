import { z } from "zod";
import { formatoCop } from "@/utils/dinero";
import { id, monto, paginacion } from "@/validations/comunes";

const registroIds = z
  .array(id)
  .min(1, "Selecciona al menos una persona.")
  .max(1000, "Selecciona 1.000 personas como máximo.")
  .optional();
const conDestino = [
  (datos: { registroIds?: string[]; cobradorId?: string }) =>
    Boolean(datos.registroIds ?? datos.cobradorId),
  "Indica las personas o el cobrador.",
] as const;

const entrega = z.strictObject({
  registroIds,
  /** `null` usa todo lo disponible. */
  monto: monto.nullable(),
  cobradorId: id.optional(),
});
/** Sirve para entregar y para confirmar. Sin `registroIds`, todo el dinero del cobrador. */
export const datosEntrega = entrega.refine(...conDestino);

/** Con el dinero que se ve en pantalla. PostgreSQL repite la comprobación con el de ese instante. */
export const datosEntregaHasta = (disponible: number) =>
  entrega
    .extend({
      monto: monto
        .max(disponible, `El monto supera lo disponible: ${formatoCop(disponible)}.`)
        .nullable(),
    })
    .refine(...conDestino);

export const consultaDinero = z
  .strictObject({ registroIds, cobradorId: id.optional() })
  .refine(...conDestino);
export type ConsultaDinero = z.infer<typeof consultaDinero>;
export type DatosEntrega = z.infer<typeof datosEntrega>;

export const filtroEntregas = z.strictObject({
  estado: z.enum(["reportada", "parcial", "confirmada", "anulada"]).optional(),
  responsableId: id.optional(),
  ...paginacion,
});
export type FiltroEntregas = z.infer<typeof filtroEntregas>;
export const soloPagina = z.strictObject(paginacion);
