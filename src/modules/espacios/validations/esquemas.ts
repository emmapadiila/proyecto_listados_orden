import { z } from "zod";
import { MONEDAS, type Moneda } from "@/types/cobros";
import { id, LARGO, monto, paginacion, texto } from "@/validations/comunes";

const nombre = texto(LARGO.negocio, "Escribe el nombre del negocio.");

export const nuevoEspacio = z.strictObject({
  nombre,
  responsable: texto(LARGO.responsable, "Escribe tu nombre."),
});
export type NuevoEspacio = z.infer<typeof nuevoEspacio>;

export const cambioEspacio = z
  .strictObject({
    nombre,
    moneda: z.enum(Object.keys(MONEDAS) as Moneda[], "Selecciona una moneda válida."),
    precioLibra: monto.nullable(),
    metodoPredeterminadoId: id.nullable(),
    notaCobro: texto(LARGO.nota).nullable(),
  })
  .partial()
  .refine((datos) => Object.keys(datos).length > 0, "Indica qué quieres cambiar.");
export type CambioEspacio = z.infer<typeof cambioEspacio>;

export const datosMetodo = z.strictObject({
  nombre: texto(LARGO.metodo, "Escribe un nombre."),
  activo: z.boolean().default(true),
});
export type DatosMetodo = z.infer<typeof datosMetodo>;

export const filtroDetalle = z
  .strictObject({
    registroId: id.optional(),
    clienteId: id.optional(),
    pagina: paginacion.pagina,
    // Cada registro trae todo su historial.
    porPagina: z.coerce.number().int().min(1).max(50).default(10),
  })
  .refine(({ registroId, clienteId }) => Boolean(registroId) !== Boolean(clienteId), {
    message: "Indica registroId o clienteId.",
  });
export type FiltroDetalle = z.infer<typeof filtroDetalle>;
