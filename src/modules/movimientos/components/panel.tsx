"use client";

import Link from "next/link";
import { useState } from "react";
import { AccesosCobros } from "@/components/shared/accesos-cobros";
import { Card } from "@/components/ui/card";
import { Icon, type NombreIcono } from "@/components/ui/icon";
import { ErrorLectura, EsqueletoFilas } from "@/components/ui/lista-progresiva";
import { PageHeader } from "@/components/ui/page-header";
import { useCifra } from "@/hooks/use-cifra";
import { useCaja, useMovimientos, useNegocio } from "@/hooks/use-datos";
import type { Caja } from "@/types/api";
import { formatoCop } from "@/utils/dinero";
import { fechaLarga, hoy } from "@/utils/fechas";
import { Graficos } from "./graficos";
import { ListaMovimientos, TIPOS_MOVIMIENTO } from "./lista-movimientos";

export function Panel() {
  const { negocio } = useNegocio();
  const [dias, setDias] = useState(7);
  const { data: caja, error, refetch } = useCaja(dias);
  const recientes = useMovimientos({ porPagina: 4 });

  return (
    <>
      <PageHeader
        kicker="Tu espacio financiero"
        title="Panel financiero"
        description={`Cobros y movimientos de ${negocio.nombre}.`}
        actions={
          <p className="hidden items-center gap-2 rounded-xl border border-line bg-paper px-3 py-2.5 text-sm font-semibold text-subtle sm:flex">
            <Icon name="calendar" size={17} />
            <span className="first-letter:uppercase">{fechaLarga(hoy())}</span>
          </p>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Saldo caja={caja} moneda={negocio.moneda} />
        <AccionesRapidas />
      </div>
      <AccesosCobros />
      {error && !caja ? (
        <Card>
          <ErrorLectura error={error} onReintentar={() => void refetch()} />
        </Card>
      ) : (
        <Graficos caja={caja?.dias ?? []} dias={dias} onDias={setDias} />
      )}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-4 pt-2 sm:px-6 sm:pt-3">
          <h2 className="text-lg font-extrabold tracking-tight">Movimientos recientes</h2>
          <Link
            href="/movimientos"
            className="flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-bold text-berry"
          >
            Ver todos <Icon name="arrow" size={16} />
          </Link>
        </div>
        {recientes.data ? (
          <ListaMovimientos movimientos={recientes.filas} />
        ) : recientes.error ? (
          <ErrorLectura error={recientes.error} onReintentar={() => void recientes.refetch()} />
        ) : (
          <EsqueletoFilas filas={4} />
        )}
      </Card>
    </>
  );
}

function Saldo({ caja, moneda }: { caja?: Caja; moneda: string }) {
  const [oculto, setOculto] = useState(false);
  const cifra = (monto?: number) => (monto === undefined ? "…" : formatoCop(monto));
  return (
    <section className="relative isolate overflow-hidden rounded-[26px] border border-[#f1d8d1] bg-linear-to-br from-petal via-[#ffe9e6] to-vanilla p-4 text-plum-deep shadow-card sm:p-6">
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute -top-9 -right-20 -z-10 h-[330px] w-[440px] text-[#bf7294]/50 sm:-right-4"
        viewBox="0 0 440 330"
        fill="none"
      >
        {Array.from({ length: 13 }, (_, i) => (
          <path
            key={i}
            stroke="currentColor"
            strokeWidth=".9"
            d={`M${260 + i * 13} -25 C${80 + i * 17} 115, ${470 - i * 6} 86, ${335 + i * 12} 217 S${95 + i * 18} 264, ${170 + i * 18} 360`}
          />
        ))}
      </svg>
      <div className="flex min-h-11 items-center gap-2.5 text-sm font-extrabold">
        <span className="grid size-8 place-items-center rounded-lg bg-paper/75 text-berry">
          <Icon name="wallet" size={17} />
        </span>
        <h2>Saldo de movimientos</h2>
        <button
          type="button"
          onClick={() => setOculto(!oculto)}
          aria-label="Ocultar saldos"
          aria-pressed={oculto}
          className="grid size-11 place-items-center rounded-lg transition-colors hover:bg-paper/60"
        >
          <Icon name={oculto ? "hidden" : "eye"} size={18} />
        </button>
      </div>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
        <strong className="max-w-full font-display text-[clamp(2rem,8.8vw,3.15rem)] leading-tight font-semibold tracking-[-0.06em] break-words">
          {oculto ? "••••••" : cifra(caja && caja.ingresos - caja.gastos)}
        </strong>
        <span className="text-sm font-bold text-subtle">{moneda}</span>
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-2 border-t border-[#c98fa6]/50 pt-3 sm:gap-5 sm:pt-4">
        {(
          [
            ["Ingresos", caja?.ingresos, "up", "bg-paper/80"],
            ["Egresos", caja?.gastos, "down", "bg-butter"],
          ] as const
        ).map(([etiqueta, monto, icono, fondo]) => (
          <div key={etiqueta} className="flex min-w-0 items-center gap-2.5">
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-lg text-berry sm:size-9 ${fondo}`}
            >
              <Icon name={icono} size={16} />
            </span>
            <div className="min-w-0">
              <dt className="text-sm font-medium text-subtle">{etiqueta}</dt>
              <dd className="text-sm font-extrabold tracking-tight break-words sm:text-lg">
                {oculto ? "••••" : cifra(monto)}
              </dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}

function AccionesRapidas() {
  const { abrir } = useCifra();
  const estilo =
    "flex min-w-0 flex-col items-center gap-2 rounded-[16px] border border-line bg-paper px-1 py-3 text-center transition hover:bg-rosewash/45 active:scale-[.98] sm:px-3 xl:flex-row xl:rounded-none xl:border-0 xl:px-0 xl:py-[11px] xl:text-left";
  return (
    <section className="xl:rounded-[24px] xl:border xl:border-line xl:bg-paper xl:px-5 xl:pt-4 xl:pb-2 xl:shadow-card">
      <h2 className="mb-2 text-lg font-extrabold tracking-tight">Acciones rápidas</h2>
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3 xl:grid-cols-1 xl:gap-0 xl:divide-y xl:divide-line">
        <Link href="/listados" className={estilo}>
          <Accion
            icon="folder"
            color={TIPOS_MOVIMIENTO.venta.color}
            label="Abrir listados"
            detalle="Personas, compras y cobros"
          />
        </Link>
        <button
          type="button"
          className={estilo}
          onClick={() => abrir({ tipo: "nuevo-movimiento", clase: "gasto" })}
        >
          <Accion
            icon="card"
            color={TIPOS_MOVIMIENTO.gasto.color}
            label="Registrar gasto"
            detalle="Salida fuera de un listado"
          />
        </button>
        <button
          type="button"
          className={estilo}
          onClick={() => abrir({ tipo: "nuevo-movimiento", clase: "abono" })}
        >
          <Accion
            icon="coins"
            color={TIPOS_MOVIMIENTO.abono.color}
            label="Ingreso adicional"
            detalle="Entrada fuera de un listado"
          />
        </button>
      </div>
    </section>
  );
}

function Accion({
  icon,
  color,
  label,
  detalle,
}: {
  icon: NombreIcono;
  color: string;
  label: string;
  detalle: string;
}) {
  return (
    <>
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${color}`}>
        <Icon name={icon} size={19} />
      </span>
      <span className="min-w-0 xl:flex-1">
        <strong className="block text-sm leading-tight">{label}</strong>
        <span className="mt-0.5 hidden text-sm text-subtle xl:block">{detalle}</span>
      </span>
      <span className="hidden text-subtle xl:block">
        <Icon name="chevron" size={16} />
      </span>
    </>
  );
}
