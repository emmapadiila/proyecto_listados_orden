import type { DiaCaja } from "@/types/api";
import type { Espacio, Movimiento, TipoMovimiento } from "@/types/cobros";
import { sumarDias } from "./fechas";

export const tituloCobro = (tipo: TipoMovimiento, nombre: string) =>
  `${tipo === "abono" ? "Abono" : "Cobro"} · ${nombre}`;

/** Gastos e ingresos manuales más los pagos de los listados de venta, del más reciente al más antiguo. */
export function reunirMovimientos(espacio: Espacio): Movimiento[] {
  const ventas = new Set(
    espacio.listados.filter(({ clase }) => clase === "venta").map(({ id }) => id),
  );
  const nombres = new Map(espacio.personas.map(({ id, nombre }) => [id, nombre]));
  const cobros = espacio.registros
    .filter(({ listadoId }) => ventas.has(listadoId))
    .flatMap((registro) =>
      registro.pagos.map((pago): Movimiento => {
        const nombre = nombres.get(registro.personaId) ?? "Sin nombre";
        return {
          id: pago.id,
          tipo: pago.tipo === "abono" ? "abono" : "venta",
          titulo: tituloCobro(pago.tipo === "abono" ? "abono" : "venta", nombre),
          monto: pago.monto,
          fecha: pago.fecha,
          listadoId: registro.listadoId,
          registroId: registro.id,
        };
      }),
    );
  return [...espacio.movimientos, ...cobros].sort(
    (a, b) => b.fecha.localeCompare(a.fecha) || a.id.localeCompare(b.id),
  );
}

export interface TotalesCaja extends Record<TipoMovimiento, number> {
  ingresos: number;
  neto: number;
  operaciones: number;
}

export function totalizar(dias: DiaCaja[]): TotalesCaja {
  const totales = { venta: 0, gasto: 0, abono: 0, operaciones: 0 };
  for (const dia of dias) {
    totales.venta += dia.venta;
    totales.gasto += dia.gasto;
    totales.abono += dia.abono;
    totales.operaciones += dia.operaciones;
  }
  const ingresos = totales.venta + totales.abono;
  return { ...totales, ingresos, neto: ingresos - totales.gasto };
}

/** Grupos de un día (7 días) o de cinco (30 días) que terminan en `hoy`. */
export function agruparFlujo(caja: DiaCaja[], dias: number, hoy: string) {
  const paso = dias === 7 ? 1 : 5;
  return Array.from({ length: Math.ceil(dias / paso) }, (_, indice) => {
    const inicio = sumarDias(hoy, 1 - dias + indice * paso);
    const fin = sumarDias(inicio, paso);
    const { ingresos, gasto } = totalizar(caja.filter(({ dia }) => dia >= inicio && dia < fin));
    return { inicio, ingresos, egresos: gasto };
  });
}
