"use client";

import { Card, CardTitle } from "@/components/ui/card";
import type { DiaCaja } from "@/types/api";
import type { TipoMovimiento } from "@/types/cobros";
import { formatoCop, formatoCopCompacto } from "@/utils/dinero";
import { deDia, diaColombia, fechaCorta, nombreDia } from "@/utils/fechas";
import { agruparFlujo, totalizar } from "@/utils/movimientos";
import { TIPOS_MOVIMIENTO } from "./lista-movimientos";

interface Props {
  caja: DiaCaja[];
  /** Cuántos días se muestran. */
  dias: number;
  onDias: (dias: number) => void;
}

export function Graficos(props: Props) {
  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <FlujoEfectivo {...props} />
      <Composicion caja={props.caja} />
    </div>
  );
}

function FlujoEfectivo({ caja, dias, onDias }: Props) {
  const grupos = agruparFlujo(caja, dias, diaColombia()).map(({ inicio, ...montos }) => ({
    ...montos,
    clave: inicio,
    inicio: deDia(inicio),
  }));
  const mayor = Math.max(40_000, ...grupos.flatMap(({ ingresos, egresos }) => [ingresos, egresos]));
  // Tope redondeado para que las cuatro divisiones den cifras limpias.
  const unidad = 10 ** (Math.floor(Math.log10(mayor)) - 1);
  const tope = Math.ceil(mayor / (4 * unidad)) * 4 * unidad;
  const alto = (monto: number) => ({ height: `${(monto / tope) * 100}%` });

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex items-start justify-between gap-2">
        <CardTitle title="Flujo de efectivo" description="Ingresos y egresos del período" />
        <select
          aria-label="Período del reporte"
          value={dias}
          onChange={(evento) => onDias(Number(evento.target.value))}
          className="min-h-11 shrink-0 rounded-[14px] border border-line bg-paper px-3 text-sm font-bold"
        >
          <option value={7}>7 días</option>
          <option value={30}>30 días</option>
        </select>
      </div>
      <div className="mt-5 flex flex-wrap gap-4 text-sm font-medium text-subtle">
        <span className="flex items-center gap-2">
          <i className="size-2.5 rounded-full bg-[#a63b6a]" />
          Ingresos
        </span>
        <span className="flex items-center gap-2">
          <i className="size-2.5 rounded-full bg-[#c78c31]" />
          Egresos
        </span>
      </div>
      <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <div
          aria-hidden="true"
          className="relative h-32 min-w-14 text-right text-xs text-subtle sm:h-36"
        >
          {[1, 0.75, 0.5, 0.25, 0].map((parte) => (
            <span
              key={parte}
              className="absolute right-0 -translate-y-1/2 whitespace-nowrap"
              style={{ top: `${(1 - parte) * 100}%` }}
            >
              {formatoCopCompacto(tope * parte)}
            </span>
          ))}
        </div>
        <div className="relative h-32 sm:h-36">
          {[0, 25, 50, 75, 100].map((posicion) => (
            <div
              key={posicion}
              aria-hidden="true"
              className="absolute inset-x-0 border-t border-dashed border-line"
              style={{ top: `${posicion}%` }}
            />
          ))}
          <div className="relative flex h-full">
            {grupos.map(({ clave, inicio, ingresos, egresos }) => (
              <div
                key={clave}
                role="img"
                aria-label={`${fechaCorta(inicio)}: ingresos ${formatoCop(ingresos)}, egresos ${formatoCop(egresos)}`}
                title={`${fechaCorta(inicio)} · ${formatoCop(ingresos)} / ${formatoCop(egresos)}`}
                className="flex min-w-0 flex-1 items-end justify-center gap-[3px] rounded-lg transition-colors hover:bg-rosewash/50 sm:gap-1.5"
              >
                <span
                  className="w-[24%] max-w-7 origin-bottom animate-grow rounded-t-[5px] bg-linear-to-t from-[#a63b6a] to-[#dc78a6]"
                  style={alto(ingresos)}
                />
                <span
                  className="w-[24%] max-w-7 origin-bottom animate-grow rounded-t-[5px] bg-linear-to-t from-[#c78c31] to-butter"
                  style={alto(egresos)}
                />
              </div>
            ))}
          </div>
        </div>
        <div aria-hidden="true" className="col-start-2 mt-2 flex text-center text-xs text-subtle">
          {grupos.map(({ clave, inicio }) => (
            <span key={clave} className="min-w-0 flex-1">
              {dias === 7 ? nombreDia(inicio) : fechaCorta(inicio)}
            </span>
          ))}
        </div>
      </div>
    </Card>
  );
}

function Composicion({ caja }: { caja: DiaCaja[] }) {
  const totales = totalizar(caja);
  const suma = totales.ingresos + totales.gasto;
  const tipos = Object.keys(TIPOS_MOVIMIENTO) as TipoMovimiento[];
  const tramos = tipos.map((tipo, indice) => {
    const previo = tipos.slice(0, indice).reduce((acumulado, otro) => acumulado + totales[otro], 0);
    const desde = (previo / suma) * 100;
    const hasta = ((previo + totales[tipo]) / suma) * 100;
    return `${TIPOS_MOVIMIENTO[tipo].punto} ${desde}% ${hasta}%`;
  });

  return (
    <Card className="p-4 sm:p-6">
      <CardTitle title="Composición" description="Por tipo de operación" />
      <div
        className="mx-auto my-4 grid size-[122px] place-items-center rounded-full"
        style={{ background: suma ? `conic-gradient(${tramos.join(", ")})` : "#f3e1e6" }}
      >
        <div className="grid size-[94px] content-center rounded-full bg-paper text-center">
          <strong className="text-[26px] leading-tight tracking-tight">
            {totales.operaciones}
          </strong>
          <span className="text-sm text-subtle">
            {totales.operaciones === 1 ? "registro" : "registros"}
          </span>
        </div>
      </div>
      <ul className="grid gap-2">
        {tipos.map((tipo) => (
          <li key={tipo} className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-2 text-subtle">
              <i
                className="size-2.5 rounded-full"
                style={{ backgroundColor: TIPOS_MOVIMIENTO[tipo].punto }}
              />
              {TIPOS_MOVIMIENTO[tipo].label}
            </span>
            <strong>{formatoCop(totales[tipo])}</strong>
          </li>
        ))}
      </ul>
    </Card>
  );
}
