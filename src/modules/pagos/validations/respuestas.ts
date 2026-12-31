import { z } from "zod";
import type { Tables } from "@/types/database";
import { clase, rol } from "@/validations/comunes";

const texto = z.string();
const opcional = z.string().nullable();
const numero = z.number();

/** La fila completa llega al navegador: si a la vista se le añade una columna, esto no compila. */
const pago = z.object({
  pago_id: texto,
  espacio_id: texto,
  registro_id: texto,
  listado_id: texto,
  listado: texto,
  clase,
  cliente_id: texto,
  cliente: texto,
  tipo: z.enum(["completo", "abono"]),
  monto: numero,
  monto_neto: numero,
  confirmado: numero,
  por_confirmar: numero,
  sin_entregar: numero,
  estado_entrega: opcional,
  metodo: texto,
  fecha: texto,
  registrado_en: texto,
  registrado_por: texto,
  registrador: texto,
  receptor_id: texto,
  receptor: texto,
  rol_receptor: rol,
  anulado_en: opcional,
  anulado_por: opcional,
  motivo_anulacion: opcional,
}) satisfies z.ZodType<Tables<"historial_pagos">>;

/** `buscar_pagos` */
export const respuestaPagos = z.object({ total: numero, monto: numero, filas: z.array(pago) });
