import type { Producto, Registro } from "@/types/cobros";

const ONZAS_POR_LIBRA = 16;
const MAXIMO_OZ = 16_000_000;
const FRACCIONES: Record<string, number> = { "¼": 0.25, "½": 0.5, "¾": 0.75 };
const decimales = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 3, useGrouping: false });

const redondear = (valor: number) => Math.round(valor * 1e6) / 1e6;

/** Lee "5", "5,5", "5½" o "5 1/2". Devuelve NaN si no es válido. */
function leerNumero(texto: string): number {
  if (/^\d{0,6}\s*[¼½¾]$/.test(texto)) {
    return Number(texto.slice(0, -1).trim()) + (FRACCIONES[texto.slice(-1)] ?? NaN);
  }
  const fraccion = /^(?:(\d{1,6})\s+)?(\d{1,2})\/(\d{1,2})$/.exec(texto);
  if (fraccion) {
    const [, entero = "0", arriba, abajo] = fraccion;
    return Number(arriba) < Number(abajo)
      ? Number(entero) + Number(arriba) / Number(abajo)
      : Number.NaN;
  }
  return /^\d{1,8}(?:[.,]\d{1,6})?$/.test(texto) ? Number(texto.replace(",", ".")) : Number.NaN;
}

/**
 * Convierte libras y onzas escritas a mano en onzas.
 * `undefined`: no se escribió peso. `null`: el peso no es válido.
 */
export function leerPeso(libras: string, onzas = ""): number | null | undefined {
  const lb = libras.trim();
  const oz = onzas.trim();
  if (!lb && !oz) return undefined;
  const total = redondear((lb ? leerNumero(lb) * ONZAS_POR_LIBRA : 0) + (oz ? leerNumero(oz) : 0));
  return total > 0 && total <= MAXIMO_OZ ? total : null;
}

export function separarPeso(pesoOz: number): { libras: number; onzas: number } {
  const libras = Math.floor(pesoOz / ONZAS_POR_LIBRA);
  return { libras, onzas: redondear(pesoOz - libras * ONZAS_POR_LIBRA) };
}

/** 88 → "5½ lb", 108 → "6 lb y 12 oz" */
export function formatoPeso(pesoOz: number): string {
  const { libras, onzas } = separarPeso(pesoOz);
  if (onzas === 8) return `${libras || ""}½ lb`;
  return [libras ? `${libras} lb` : "", onzas ? `${decimales.format(onzas)} oz` : ""]
    .filter(Boolean)
    .join(" y ");
}

export const precioPorPeso = (precioLibra: number, pesoOz: number) =>
  Math.round((precioLibra * pesoOz) / ONZAS_POR_LIBRA);

export const pesoRegistro = (registro: Registro) =>
  redondear(registro.productos.reduce((suma, { pesoOz = 0 }) => suma + pesoOz, 0));

/** Peso o cantidad de un producto, o texto vacío si no tiene. */
export function medidaProducto({ pesoOz, cantidad }: Pick<Producto, "pesoOz" | "cantidad">) {
  if (pesoOz) return formatoPeso(pesoOz);
  if (cantidad) return `${decimales.format(cantidad)} ${cantidad === 1 ? "unidad" : "unidades"}`;
  return "";
}

/** Lee una cantidad de unidades. Devuelve 0 si no es válida. */
export function leerCantidad(texto: string): number {
  const limpio = texto.trim();
  return /^\d{1,6}(?:[.,]\d{1,3})?$/.test(limpio) ? Number(limpio.replace(",", ".")) : 0;
}
