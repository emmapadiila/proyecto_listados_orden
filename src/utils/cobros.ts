import type { DatosPago } from "@/types/api";

/** Un pago que la pantalla ya muestra, antes de que el servidor lo confirme. */
export interface Cobro {
  id: string;
  registroId: string;
  listadoId: string;
  cliente: string;
  datos: DatosPago;
  monto: number;
  /** Lo que debía la persona según el servidor, antes de los cobros de esta lista. */
  base: number;
  /**
   * - `guardando`: enviado, sin respuesta.
   * - `guardado`: confirmado. Sigue en la lista mientras otro cobro de la misma persona espera.
   * - `fallido`: no cuenta para el saldo. Espera a que la persona decida.
   */
  estado: "guardando" | "guardado" | "fallido";
  error?: { mensaje: string; reintentable: boolean };
}

const cuenta = ({ estado }: Cobro) => estado !== "fallido";
const deRegistro =
  (registroId: string) =>
  (cobro: Cobro): boolean =>
    cobro.registroId === registroId;

/** Empieza un cobro, o reintenta uno fallido con el mismo `id`. */
export function empezar(cobros: Cobro[], nuevo: Omit<Cobro, "estado" | "error">): Cobro[] {
  const otros = cobros.filter(({ id }) => id !== nuevo.id);
  // El saldo que se ve ya descuenta los cobros en curso: todos parten del mismo saldo real.
  const previo = otros.filter(cuenta).find(deRegistro(nuevo.registroId));
  return [...otros, { ...nuevo, base: previo?.base ?? nuevo.base, estado: "guardando" }];
}

/** Cuando ya no espera ninguno, el saldo del servidor los incluye todos y sobran aquí. */
function limpiar(cobros: Cobro[], registroId: string): Cobro[] {
  const suyos = cobros.filter(deRegistro(registroId));
  if (suyos.some(({ estado }) => estado === "guardando")) return cobros;
  return cobros.filter((cobro) => cobro.registroId !== registroId || cobro.estado === "fallido");
}

export function terminar(cobros: Cobro[], id: string, error?: Cobro["error"]): Cobro[] {
  const cobro = cobros.find((otro) => otro.id === id);
  if (!cobro) return cobros;
  const estado = error ? "fallido" : "guardado";
  return limpiar(
    cobros.map((otro) => (otro.id === id ? { ...otro, estado, error } : otro)),
    cobro.registroId,
  );
}

/**
 * Lo que debe la persona contando los cobros en curso. Se elige el menor porque una lectura del
 * servidor puede incluir ya alguno de ellos: así ninguno se descuenta dos veces, y retirar uno
 * rechazado no afecta a los demás.
 */
export function saldoConCobros(cobros: Cobro[], registroId: string, debe: number): number {
  const suyos = cobros.filter((cobro) => cobro.registroId === registroId && cuenta(cobro));
  const [primero] = suyos;
  if (!primero) return debe;
  const esperado = suyos.reduce((saldo, { monto }) => saldo - monto, primero.base);
  return Math.max(0, Math.min(debe, esperado));
}

/** La fila de una persona, con los cobros en curso. */
export function filaConCobros<
  T extends { registroId: string; total: number; debe: number; pagado: number; estadoPago: string },
>(fila: T, cobros: Cobro[]): T {
  const debe = saldoConCobros(cobros, fila.registroId, fila.debe);
  if (debe === fila.debe) return fila;
  return {
    ...fila,
    debe,
    pagado: fila.total - debe,
    estadoPago: debe ? "parcial" : "pagado",
  };
}
