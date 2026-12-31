/**
 * Forma de los JSON que devuelven las funciones de PostgreSQL. Los tipos generados solo dicen
 * `Json`: aquí se comprueban al recibirlos, en vez de afirmarlos con una conversión.
 * Lo que no se declara se descarta. Las fechas llegan como texto.
 */
import { z } from "zod";
import type { ResumenNegocio } from "@/types/api";
import type { Categoria, Metodo } from "@/types/cobros";
import type { Tables } from "@/types/database";
import { clase, rol } from "@/validations/comunes";

const texto = z.string();
const opcional = z.string().nullable();
const numero = z.number();

/** Las columnas usadas de una tabla o vista deben tener el tipo que genera Supabase. */
type Columnas<T, K extends keyof T> = z.ZodType<Pick<T, K>>;

const espacio = z.object({
  id: texto,
  nombre: texto,
  moneda: z.enum(["COP", "USD"]),
  precio_libra: numero.nullable(),
  metodo_predeterminado_id: opcional,
  nota_cobro: opcional,
}) satisfies Columnas<
  Tables<"espacios">,
  "id" | "nombre" | "moneda" | "precio_libra" | "metodo_predeterminado_id" | "nota_cobro"
>;

const responsable = z.object({
  id: texto,
  nombre: texto,
  rol,
  activo: z.boolean(),
  correo: opcional,
  usuario_id: opcional,
}) satisfies Columnas<
  Tables<"responsables">,
  "id" | "nombre" | "rol" | "activo" | "correo" | "usuario_id"
>;

export const respuestaNegocio = z.object({
  espacio,
  responsables: z.array(responsable),
  categorias: z.array(z.object({ id: texto, nombre: texto }) satisfies z.ZodType<Categoria>),
  metodos: z.array(
    z.object({
      id: texto,
      nombre: texto,
      propio: z.boolean(),
      activo: z.boolean(),
    }) satisfies z.ZodType<Metodo>,
  ),
});
export type DatosNegocio = z.infer<typeof respuestaNegocio>;

const resumenClase = z.object({
  listados: numero,
  archivados: numero,
  personas: numero,
  total: numero,
  pagado: numero,
  debe: numero,
  confirmado: numero,
  porConfirmar: numero,
  sinEntregar: numero,
});
export const respuestaResumen = z.object({
  venta: resumenClase,
  prestamo: resumenClase,
  deudores: numero,
  pagos: numero,
}) satisfies z.ZodType<ResumenNegocio>;

/** Cómo era una persona antes o después de una edición. */
export const foto = z.object({
  cliente: texto,
  total: numero,
  productos: z.array(
    z.object({
      concepto: texto,
      monto: numero,
      // Las fotos guardadas no siempre incluyen las medidas.
      peso_oz: numero.nullish(),
      cantidad: numero.nullish(),
    }),
  ),
});
export type Foto = z.infer<typeof foto>;

const listado = z.object({
  id: texto,
  nombre: texto,
  clase,
  precio: numero.nullable(),
  unidad: z.enum(["libra", "unidad"]),
  creado_en: texto,
  creado_por: texto,
  categoria_id: opcional,
  archivado_en: opcional,
}) satisfies Columnas<
  Tables<"listados">,
  | "id"
  | "nombre"
  | "clase"
  | "precio"
  | "unidad"
  | "creado_en"
  | "creado_por"
  | "categoria_id"
  | "archivado_en"
>;
export type FilaListado = z.infer<typeof listado>;

const partida = z.object({ pago_id: texto, monto: numero });
const traslado = z.object({ id: texto, fecha: texto, registrado_por: texto });

/** Todas las filas son del mismo instante. */
export const respuestaRegistros = z.object({
  total: numero,
  cliente: z
    .object({
      cliente_id: texto,
      nombre: texto,
      registros: numero,
      total: numero,
      pagado: numero,
      debe: numero.nullable(),
    })
    .nullable(),
  listados: z.array(listado),
  clientes: z.array(z.object({ id: texto, nombre: texto })),
  registros: z.array(
    z.object({ id: texto, listado_id: texto, cliente_id: texto, fecha_devolucion: opcional }),
  ),
  productos: z.array(
    z.object({
      id: texto,
      registro_id: texto,
      concepto: texto,
      monto: numero,
      peso_oz: numero.nullable(),
      cantidad: numero.nullable(),
      creado_en: texto,
      registrado_por: texto,
    }),
  ),
  pagos: z.array(
    z.object({
      pago_id: texto,
      registro_id: texto,
      tipo: z.enum(["completo", "abono"]),
      monto_neto: numero,
      metodo: texto,
      fecha: texto,
      registrado_en: texto,
      registrado_por: texto,
      receptor_id: texto,
      rol_receptor: rol,
    }),
  ),
  cambios: z.array(
    z.object({
      id: texto,
      registro_id: texto,
      creado_en: texto,
      autor_id: texto,
      antes: foto,
      despues: foto,
    }),
  ),
  entregas: z.array(traslado),
  entrega_partidas: z.array(partida.extend({ entrega_id: texto })),
  confirmaciones: z.array(traslado),
  confirmacion_partidas: z.array(partida.extend({ confirmacion_id: texto, entrega_id: opcional })),
  ajustes: z.array(
    z.object({
      id: texto,
      pago_id: texto,
      fecha: texto,
      registrado_por: texto,
      monto: numero,
      motivo: texto,
      efecto_confirmado: numero,
    }),
  ),
});
export type DatosRegistros = z.infer<typeof respuestaRegistros>;
