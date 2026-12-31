import { z } from "zod";
import type { FilaCliente } from "@/types/api";

const numero = z.number();
const cliente = z.object({
  clienteId: z.string(),
  nombre: z.string(),
  registros: numero,
  total: numero,
  pagado: numero,
  debe: numero,
}) satisfies z.ZodType<FilaCliente>;

/** `buscar_clientes` */
export const respuestaClientes = z.object({
  total: numero,
  debe: numero,
  filas: z.array(cliente),
});
