import { z } from "zod";
import {
  busqueda,
  cantidad,
  clase,
  fechaDia,
  id,
  LARGO,
  metodo,
  monto,
  montoOCero,
  paginacion,
  pesoOz,
  texto,
} from "@/validations/comunes";

const nombre = texto(LARGO.listado, "Escribe el nombre del listado.");
const persona = texto(LARGO.persona, "Escribe el nombre de la persona.");
const unidad = z.enum(["libra", "unidad"], "Selecciona libra o unidad.");

export const nuevoListado = z
  .strictObject({
    nombre,
    clase,
    precio: monto.optional(),
    unidad: unidad.default("libra"),
    categoriaId: id.optional(),
  })
  .refine((datos) => datos.clase === "venta" || datos.precio === undefined, {
    path: ["precio"],
    message: "Un listado de préstamos no lleva precio.",
  });
export type NuevoListado = z.infer<typeof nuevoListado>;

export const cambioListado = z
  .strictObject({
    nombre,
    precio: monto.nullable(),
    unidad,
    categoriaId: id.nullable(),
  })
  .partial()
  .refine((datos) => Object.keys(datos).length > 0, "Indica qué quieres cambiar.");
export type CambioListado = z.infer<typeof cambioListado>;

export const datosDuplicado = z.strictObject({
  nombre,
  /** Las personas se copian sin compras, pagos ni deudas. */
  conPersonas: z.boolean(),
});
export type DatosDuplicado = z.infer<typeof datosDuplicado>;

export const filtroListados = z.strictObject({
  q: busqueda,
  clase: clase.optional(),
  estado: z.enum(["activos", "archivados", "todos"]).default("activos"),
  categoriaId: id.optional(),
  ...paginacion,
});
export type FiltroListados = z.infer<typeof filtroListados>;

export const filtroRegistros = z.strictObject({
  q: busqueda,
  /** `deben` reúne pendientes y parciales. */
  estado: z.enum(["pendiente", "parcial", "pagado", "deben", "sin_entregar"]).optional(),
  metodoId: id.optional(),
  receptorId: id.optional(),
  registroId: id.optional(),
  ...paginacion,
});
export type FiltroRegistros = z.infer<typeof filtroRegistros>;

export const datosPersona = z.strictObject({
  nombre: persona,
  productos: z
    .array(
      z.strictObject({
        id: id.optional(),
        concepto: texto(LARGO.concepto, "Escribe un concepto."),
        /** Sin monto se calcula con el precio del listado. */
        monto: monto.optional(),
        pesoOz: pesoOz.optional(),
        cantidad: cantidad.optional(),
      }),
    )
    .min(1, "Incluye al menos un producto.")
    .max(200, "Incluye 200 productos como máximo."),
  /** Solo préstamos. */
  fechaDevolucion: fechaDia.optional(),
});
export type DatosPersona = z.infer<typeof datosPersona>;

export const fechaDevolucion = z.strictObject({ fecha: fechaDia.nullable() });

export const datosImportacion = z.strictObject({
  receptorId: z.uuid("Selecciona quién recibió el dinero."),
  filas: z
    .array(
      z.strictObject({
        nombre: persona,
        total: monto,
        /** Acumulado, no un pago adicional. */
        pagado: montoOCero,
        pesoOz: pesoOz.optional(),
        cantidad: cantidad.optional(),
        metodo: metodo.optional(),
      }),
    )
    .min(1, "No hay filas para importar.")
    .max(500, "Importa 500 personas como máximo."),
});
export type DatosImportacion = z.infer<typeof datosImportacion>;

export const textoImportacion = z.strictObject({
  texto: texto(100_000, "Pega al menos una línea para revisar."),
});

export const datosCategoria = z.strictObject({
  nombre: texto(LARGO.categoria, "Escribe un nombre."),
});
