const numero = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
const compacto = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });

export const MONTO_MAXIMO = 99_999_999_999;

/** 50000 → "$50.000" */
export function formatoCop(monto: number): string {
  return `${monto < 0 ? "−" : ""}$${numero.format(Math.abs(monto))}`;
}

export const describirAjuste = (monto: number, motivo: string) =>
  `Corrección de un pago: ${monto > 0 ? "+" : ""}${formatoCop(monto)}. Motivo: ${motivo}`;

/** 50000 → "$50 mil", 1200000 → "$1,2 M" */
export function formatoCopCompacto(monto: number): string {
  if (monto >= 1_000_000) return `$${compacto.format(monto / 1_000_000)} M`;
  return monto >= 1_000 ? `$${compacto.format(monto / 1_000)} mil` : `$${monto}`;
}

export function montoValido(monto: number): boolean {
  return Number.isSafeInteger(monto) && monto > 0 && monto <= MONTO_MAXIMO;
}

/**
 * Entiende un importe escrito a mano: "50000", "$50.000", "50,000" o "50.000,00".
 * No decide si es aceptable: devuelve también negativos y decimales, para que la validación
 * explique qué pasa. `undefined` si no se escribió nada y `NaN` si no es un número.
 */
export function interpretarCop(texto: string): number | undefined {
  const escrito = texto.trim();
  if (!escrito) return undefined;
  const negativo = /^(?:COP\s*)?(?:\$\s*)?[-−]/i.test(escrito);
  const limpio = escrito
    .replace(/^(?:COP\s*)?(?:[-−]\s*)?(?:\$\s*)?(?:[-−]\s*)?/i, "")
    .replace(/\s+/g, " ")
    .replace(/^(\d{1,3}(?:\.\d{3})+),00$/, "$1");
  let monto = Number.NaN;
  if (/^(?:\d+|\d{1,3}([., ])\d{3}(?:\1\d{3})*)$/.test(limpio)) {
    monto = Number(limpio.replace(/[., ]/g, ""));
  } else if (/^\d+[.,]\d+$/.test(limpio)) {
    monto = Number(limpio.replace(",", "."));
  }
  return negativo ? -monto : monto;
}

/** Como `interpretarCop`, pero 0 si no es un importe que se pueda cobrar. */
export function leerCop(texto: string): number {
  const monto = interpretarCop(texto) ?? 0;
  return montoValido(monto) ? monto : 0;
}
