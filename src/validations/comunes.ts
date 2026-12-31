/**
 * Piezas de los esquemas de validación. Las comparten el navegador y el servidor: aquí no puede
 * haber nada exclusivo de uno de los dos (ESLint lo comprueba).
 */
import { z } from "zod";
import { MONTO_MAXIMO } from "@/utils/dinero";

// Lo que no tiene un mensaje propio nunca muestra el texto técnico de Zod.
z.config({
  customError: ({ code }) =>
    code === "unrecognized_keys" ? "Hay datos que no corresponden." : "Este dato no es válido.",
});

/** Caracteres que admite cada texto. Los formularios los usan también en `maxLength`. */
export const LARGO = {
  negocio: 80,
  responsable: 64,
  listado: 64,
  persona: 80,
  concepto: 80,
  categoria: 40,
  metodo: 40,
  motivo: 300,
  nota: 300,
  correo: 254,
  clave: 72,
} as const;
export const CLAVE_MINIMA = 8;

export const id = z.uuid("Identificador no válido.");

export const texto = (maximo: number, vacio = "Este dato es obligatorio.") =>
  z
    .string(vacio)
    .trim()
    .min(1, vacio)
    .max(maximo, `Usa ${maximo} caracteres como máximo.`)
    .refine((valor) => !valor.includes("\0"), "Contiene caracteres no válidos.");

const pesos = z.int({
  error: ({ input }) => {
    if (input === undefined || input === null) return "Escribe un monto.";
    return typeof input === "number" && Number.isFinite(input)
      ? "Usa pesos enteros, sin decimales."
      : "Escribe un monto válido en pesos.";
  },
});
const MUY_ALTO = "El monto es demasiado alto.";

export const monto = pesos.min(1, "El monto debe ser mayor a cero.").max(MONTO_MAXIMO, MUY_ALTO);
/** Lo ya pagado, o el valor correcto de un pago, que puede no haber existido. */
export const montoOCero = pesos
  .min(0, "El monto no puede ser negativo.")
  .max(MONTO_MAXIMO, MUY_ALTO);
/** Lo que falta o sobra. */
export const diferencia = pesos
  .min(-MONTO_MAXIMO, MUY_ALTO)
  .max(MONTO_MAXIMO, MUY_ALTO)
  .refine((valor) => valor !== 0, "El valor no cambia nada.");

/** Cada negocio tiene los suyos: PostgreSQL comprueba que exista y esté activo. */
export const metodo = texto(LARGO.metodo, "Selecciona un método de pago.");
export const rol = z.enum(["Administrador", "Cobrador"], "Selecciona un rol válido.");
export const clase = z.enum(["venta", "prestamo"], "Selecciona venta o préstamo.");
export const correo = z
  .email("Escribe un correo válido.")
  .max(LARGO.correo, `Usa ${LARGO.correo} caracteres como máximo.`)
  .toLowerCase();
export const motivo = z.strictObject({ motivo: texto(LARGO.motivo, "Escribe el motivo.") });

export const fechaDia = z.iso
  .date("Escribe una fecha válida.")
  .refine((valor) => valor >= "2000-01-01" && valor < "2100-01-01", "Revisa el año.");

const PESO = "Revisa el peso: escribe libras u onzas mayores a cero, o deja ambos campos vacíos.";
export const pesoOz = z.number(PESO).positive(PESO).max(16_000_000, "El peso es demasiado alto.");
const CANTIDAD = "Escribe una cantidad mayor a cero, o deja ese campo vacío.";
export const cantidad = z
  .number(CANTIDAD)
  .min(0.001, CANTIDAD)
  .max(999_999, "La cantidad es demasiado alta.");

/** Texto de búsqueda, sin importar tildes ni mayúsculas. */
export const busqueda = z
  .string()
  .trim()
  .max(80, "Usa 80 caracteres como máximo.")
  .refine((valor) => !valor.includes("\0"), "Contiene caracteres no válidos.")
  .default("");

export const paginacion = {
  pagina: z.coerce.number().int().min(1).max(100_000).default(1),
  porPagina: z.coerce.number().int().min(1).max(200).default(50),
};
