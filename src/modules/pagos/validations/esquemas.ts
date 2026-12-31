import { z } from "zod";
import { formatoCop } from "@/utils/dinero";
import { busqueda, diferencia, id, metodo, monto, motivo, paginacion } from "@/validations/comunes";

const pago = z.strictObject({
  /** `null` paga todo el saldo. Es obligatorio escribirlo: omitirlo por error no debe cobrar todo. */
  monto: monto.nullable(),
  /** El saldo que vio quien autoriza pagar todo. Si ya cambió, PostgreSQL no cobra. */
  saldo: monto.optional(),
  metodo,
  /** Quién recibió el dinero. Quién lo registra sale de la sesión. */
  receptorId: z.uuid("Selecciona quién recibió el dinero."),
  fecha: z.iso
    .datetime({ offset: true, message: "La fecha no es válida." })
    .refine((fecha) => Date.parse(fecha) >= Date.UTC(2000, 0, 1), "Revisa el año.")
    .optional(),
});
const indicaSaldo = (datos: { monto: number | null; saldo?: number }) =>
  datos.monto !== null || datos.saldo !== undefined;
const FALTA_SALDO = { path: ["saldo"], message: "Indica el saldo que vas a cobrar." };

export const datosPago = pago.refine(indicaSaldo, FALTA_SALDO);
export type DatosPago = z.infer<typeof datosPago>;

/**
 * Lo mismo, con el saldo que se ve en pantalla. Solo es una ayuda: quien decide es PostgreSQL,
 * que bloquea a la persona y compara con el saldo de ese instante.
 */
export const datosPagoHasta = (saldo: number) =>
  pago
    .extend({
      monto: monto
        .max(saldo, `El abono supera el saldo pendiente de ${formatoCop(saldo)}.`)
        .nullable(),
    })
    .refine(indicaSaldo, FALTA_SALDO);

export const datosAjuste = z
  .strictObject({
    tipo: z.enum(["pago", "sin_entregar", "recepcion"], "Selecciona un tipo de ajuste válido."),
    /** Diferencia: positiva si faltaba dinero, negativa si sobraba. */
    monto: diferencia,
    ...motivo.shape,
  })
  .refine(({ tipo, monto: valor }) => tipo === "pago" || valor < 0, {
    path: ["monto"],
    message: "Este ajuste solo puede restar.",
  });
export type DatosAjuste = z.infer<typeof datosAjuste>;

const ESTADOS = ["sin_entregar", "por_confirmar", "parcial", "confirmado", "anulado"] as const;

export const filtroPagos = z
  .strictObject({
    /** Persona o listado. */
    q: busqueda,
    tipo: z.enum(["completo", "abono"]).optional(),
    metodoId: id.optional(),
    registroId: id.optional(),
    listadoId: id.optional(),
    clienteId: id.optional(),
    receptorId: id.optional(),
    estado: z.enum(ESTADOS).optional(),
    ...paginacion,
  })
  .refine(({ estado, q, tipo, metodoId }) => !estado || !(q || tipo || metodoId), {
    path: ["estado"],
    message: "No se combina con q, tipo ni metodoId.",
  });
export type FiltroPagos = z.infer<typeof filtroPagos>;
