import type { AccionEntrega } from "@/types/api";
import type { Espacio, Pago, PartidaDinero, Registro, Responsable } from "@/types/cobros";
import { diaColombia } from "./fechas";

const sumar = (valores: { monto: number }[]) =>
  valores.reduce((suma, { monto }) => suma + monto, 0);

export const totalRegistro = (registro: Registro) => sumar(registro.productos);
export const pagadoRegistro = (registro: Registro) => sumar(registro.pagos);
export const saldoRegistro = (registro: Registro) =>
  totalRegistro(registro) - pagadoRegistro(registro);

/** Cuánto de cada pago se entregó y se confirmó. */
export interface EstadoDinero {
  /** Por pago: reportado como entregado o confirmado directamente. */
  entregado: Map<string, number>;
  /** Por pago: confirmado por un administrador. */
  confirmado: Map<string, number>;
  /** Por entrega y pago: parte de esa entrega ya confirmada. */
  confirmadoPorEntrega: Map<string, number>;
}

const claveEntrega = (entregaId: string, pagoId: string) => `${entregaId}:${pagoId}`;

export function calcularEstadoDinero(
  espacio: Pick<Espacio, "entregas" | "confirmaciones">,
): EstadoDinero {
  const estado: EstadoDinero = {
    entregado: new Map(),
    confirmado: new Map(),
    confirmadoPorEntrega: new Map(),
  };
  const acumular = (mapa: Map<string, number>, clave: string, monto: number) =>
    mapa.set(clave, (mapa.get(clave) ?? 0) + monto);

  for (const { partidas } of espacio.entregas) {
    for (const { pagoId, monto } of partidas) acumular(estado.entregado, pagoId, monto);
  }
  for (const { entregaId, partidas } of espacio.confirmaciones) {
    for (const { pagoId, monto } of partidas) {
      acumular(estado.confirmado, pagoId, monto);
      if (entregaId) {
        acumular(estado.confirmadoPorEntrega, claveEntrega(entregaId, pagoId), monto);
      } else {
        acumular(estado.entregado, pagoId, monto);
      }
    }
  }
  return estado;
}

/** Dónde está el dinero de un pago. La suma de las tres partes es el monto. */
export interface UbicacionPago {
  confirmado: number;
  sinEntregar: number;
  porConfirmar: number;
}

export function ubicarPago(pago: Pago, dinero: EstadoDinero): UbicacionPago {
  if (pago.rolReceptor === "Administrador") {
    return { confirmado: pago.monto, sinEntregar: 0, porConfirmar: 0 };
  }
  const confirmado = dinero.confirmado.get(pago.id) ?? 0;
  const sinEntregar = pago.monto - (dinero.entregado.get(pago.id) ?? 0);
  return { confirmado, sinEntregar, porConfirmar: pago.monto - confirmado - sinEntregar };
}

export interface Resumen extends UbicacionPago {
  total: number;
  pagado: number;
  debe: number;
}

export function resumir(registros: Registro[], dinero: EstadoDinero): Resumen {
  const resumen: Resumen = {
    total: 0,
    pagado: 0,
    debe: 0,
    confirmado: 0,
    sinEntregar: 0,
    porConfirmar: 0,
  };
  for (const registro of registros) {
    resumen.total += totalRegistro(registro);
    for (const pago of registro.pagos) {
      const ubicacion = ubicarPago(pago, dinero);
      resumen.pagado += pago.monto;
      resumen.confirmado += ubicacion.confirmado;
      resumen.sinEntregar += ubicacion.sinEntregar;
      resumen.porConfirmar += ubicacion.porConfirmar;
    }
  }
  resumen.debe = resumen.total - resumen.pagado;
  return resumen;
}

export interface PartidaDisponible extends PartidaDinero {
  entregaId?: string;
  cobradorId: string;
}

/**
 * Dinero que el responsable activo puede entregar o confirmar.
 * Un cobrador solo entrega lo suyo. Un administrador confirma primero lo ya reportado.
 */
export function partidasDisponibles(
  espacio: Espacio,
  registroIds: string[],
  accion: AccionEntrega,
  cobradorId?: string,
): PartidaDisponible[] {
  const activo = responsableActivo(espacio);
  const esAdmin = activo.rol === "Administrador";
  if (accion === "confirmar" && !esAdmin) return [];

  const ids = new Set(registroIds);
  const dinero = calcularEstadoDinero(espacio);
  const pagos = new Map<string, { pago: Pago; registroId: string }>();
  for (const registro of espacio.registros) {
    if (!ids.has(registro.id)) continue;
    for (const pago of registro.pagos) {
      if (
        pago.rolReceptor === "Cobrador" &&
        (!cobradorId || pago.receptorId === cobradorId) &&
        (esAdmin || pago.receptorId === activo.id)
      ) {
        pagos.set(pago.id, { pago, registroId: registro.id });
      }
    }
  }

  const partidas: PartidaDisponible[] = [];
  if (accion === "confirmar") {
    for (const entrega of espacio.entregas) {
      for (const partida of entrega.partidas) {
        const origen = pagos.get(partida.pagoId);
        const yaConfirmado =
          dinero.confirmadoPorEntrega.get(claveEntrega(entrega.id, partida.pagoId)) ?? 0;
        if (origen && partida.monto > yaConfirmado) {
          partidas.push({
            ...partida,
            monto: partida.monto - yaConfirmado,
            entregaId: entrega.id,
            cobradorId: origen.pago.receptorId,
          });
        }
      }
    }
  }
  const porFecha = [...pagos.values()].sort((a, b) => a.pago.fecha.localeCompare(b.pago.fecha));
  for (const { pago, registroId } of porFecha) {
    const monto = pago.monto - (dinero.entregado.get(pago.id) ?? 0);
    if (monto > 0)
      partidas.push({ pagoId: pago.id, registroId, monto, cobradorId: pago.receptorId });
  }
  return partidas;
}

export const sumarPartidas = sumar;

/** Vale para el negocio y para la demostración completa. */
type ConResponsables = Pick<Espacio, "responsables" | "responsableActivoId">;

export function responsableActivo(espacio: ConResponsables): Responsable {
  const activo =
    espacio.responsables.find(({ id }) => id === espacio.responsableActivoId) ??
    espacio.responsables[0];
  if (!activo) throw new Error("No hay responsables registrados.");
  return activo;
}

export const esAdministrador = ({ rol }: Responsable) => rol === "Administrador";
export const estaActivo = ({ activo }: Responsable) => activo !== false;

/** Préstamo con saldo cuyo día de devolución ya pasó, según la hora de Colombia. */
export const estaVencido = (registro: Registro) =>
  Boolean(registro.fechaDevolucion) &&
  registro.fechaDevolucion! < diaColombia() &&
  saldoRegistro(registro) > 0;

export const nombreResponsable = (espacio: Pick<Espacio, "responsables">, id: string) =>
  espacio.responsables.find((responsable) => responsable.id === id)?.nombre ?? "Sin datos";

export const nombrePersona = (espacio: Pick<Espacio, "personas">, id: string) =>
  espacio.personas.find((persona) => persona.id === id)?.nombre ?? "Sin nombre";
