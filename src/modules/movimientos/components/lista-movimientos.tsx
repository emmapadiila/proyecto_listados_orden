"use client";

import { EmptyState } from "@/components/ui/empty-state";
import { Icon, type NombreIcono } from "@/components/ui/icon";
import { useCifra } from "@/hooks/use-cifra";
import type { Movimiento, TipoMovimiento } from "@/types/cobros";
import { formatoCop } from "@/utils/dinero";
import { fechaCorta } from "@/utils/fechas";

export const TIPOS_MOVIMIENTO: Record<
  TipoMovimiento,
  { label: string; icon: NombreIcono; color: string; punto: string }
> = {
  venta: { label: "Venta", icon: "bag", color: "bg-rosewash text-berry", punto: "#a63b6a" },
  gasto: { label: "Gasto", icon: "card", color: "bg-vanilla text-[#714516]", punto: "#c78c31" },
  abono: { label: "Abono", icon: "coins", color: "bg-[#f4e8f3] text-plum", punto: "#795476" },
};

export type Orden = "fecha" | "monto";

export function IconoMovimiento({ tipo }: { tipo: TipoMovimiento }) {
  const { color, icon } = TIPOS_MOVIMIENTO[tipo];
  return (
    <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${color}`}>
      <Icon name={icon} size={19} />
    </span>
  );
}

export const montoConSigno = ({ tipo, monto }: Movimiento) =>
  `${tipo === "gasto" ? "−" : "+"}${formatoCop(monto)}`;

const COLUMNAS = "lg:grid-cols-[minmax(0,1.6fr)_1fr_1fr_1fr] lg:gap-3";

export function ListaMovimientos({
  movimientos,
  tabla,
}: {
  movimientos: Movimiento[];
  /** En computador se muestra como tabla ordenable. */
  tabla?: { orden: Orden; onOrden: (orden: Orden) => void };
}) {
  const { abrir } = useCifra();
  if (!movimientos.length) {
    return (
      <EmptyState
        icon="moves"
        title="No hay movimientos que mostrar"
        description="Los cobros, ingresos y gastos aparecerán aquí."
      />
    );
  }
  return (
    <>
      {tabla && (
        <div
          className={`hidden items-center border-y border-line bg-rosewash/65 px-6 text-sm font-semibold text-subtle lg:grid ${COLUMNAS}`}
        >
          <span>Concepto</span>
          <span>Tipo</span>
          {(["fecha", "monto"] as const).map((orden) => (
            <button
              key={orden}
              type="button"
              aria-pressed={tabla.orden === orden}
              onClick={() => tabla.onOrden(orden)}
              className={`flex min-h-11 items-center gap-1 capitalize aria-pressed:font-extrabold aria-pressed:text-berry ${orden === "monto" ? "justify-end" : ""}`}
            >
              {orden} <Icon name="sort" size={15} />
            </button>
          ))}
        </div>
      )}
      <ul className="divide-y divide-line">
        {movimientos.map((movimiento) => {
          const { id, tipo, titulo, fecha } = movimiento;
          const { label } = TIPOS_MOVIMIENTO[tipo];
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => abrir({ tipo: "movimiento", movimiento })}
                className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3 text-left transition-colors hover:bg-rosewash/45 sm:px-6 ${tabla ? COLUMNAS : ""}`}
              >
                <span className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                  <IconoMovimiento tipo={tipo} />
                  <span className="min-w-0">
                    <strong className="block truncate text-sm">{titulo}</strong>
                    <span
                      className={`block truncate text-sm text-subtle ${tabla ? "lg:hidden" : ""}`}
                    >
                      {label} · {fechaCorta(fecha)}
                    </span>
                  </span>
                </span>
                {tabla && (
                  <>
                    <span className="hidden text-sm text-subtle lg:block">{label}</span>
                    <span className="hidden text-sm text-subtle lg:block">{fechaCorta(fecha)}</span>
                  </>
                )}
                <span
                  className={`text-right text-sm font-extrabold ${tipo === "gasto" ? "text-ink" : "text-berry"}`}
                >
                  {montoConSigno(movimiento)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
