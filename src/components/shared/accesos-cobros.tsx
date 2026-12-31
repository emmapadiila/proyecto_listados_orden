"use client";

import Link from "next/link";
import { Icon, type NombreIcono } from "@/components/ui/icon";
import { useResumen } from "@/hooks/use-datos";
import type { ResumenNegocio } from "@/types/api";
import { formatoCop } from "@/utils/dinero";
import { plural } from "@/utils/texto";

interface Acceso {
  href: string;
  label: string;
  detalle: string;
  icon: NombreIcono;
  tono: string;
}

/** Accesos a las pantallas de control, con su cifra más importante. */
export function AccesosCobros() {
  const { data: resumen } = useResumen();
  /** Mientras no llegan las cifras, el acceso ya se puede usar. */
  const cifra = (describir: (datos: ResumenNegocio) => string) =>
    resumen ? describir(resumen) : "…";
  const enCamino = ({ venta, prestamo }: ResumenNegocio) =>
    venta.sinEntregar + venta.porConfirmar + prestamo.sinEntregar + prestamo.porConfirmar;

  const accesos: Acceso[] = [
    {
      href: "/clientes",
      label: "Personas",
      detalle: cifra(({ deudores }) => `${deudores} con saldo`),
      icon: "people",
      tono: "bg-rosewash text-berry",
    },
    {
      href: "/pagos",
      label: "Historial de pagos",
      detalle: cifra(({ pagos }) => plural(pagos, "pago")),
      icon: "history",
      tono: "bg-vanilla text-plum",
    },
    {
      href: "/entregas",
      label: "Entregas de dinero",
      detalle: cifra((datos) => `${formatoCop(enCamino(datos))} en camino`),
      icon: "box",
      tono: "bg-peach text-plum",
    },
    {
      href: "/prestamos",
      label: "Préstamos",
      detalle: cifra(({ prestamo }) => `${formatoCop(prestamo.debe)} por cobrar`),
      icon: "coins",
      tono: "bg-[#f5e8f5] text-plum",
    },
  ];

  return (
    <nav aria-label="Control de cobros" className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
      {accesos.map(({ href, label, detalle, icon, tono }) => (
        <Link
          key={href}
          href={href}
          className="flex min-w-0 items-center gap-2.5 rounded-[18px] border border-line bg-paper p-3 shadow-card transition-[box-shadow,transform] hover:shadow-float active:scale-[.98] sm:p-4"
        >
          <span
            className={`grid size-10 shrink-0 place-items-center rounded-xl max-[359px]:hidden ${tono}`}
          >
            <Icon name={icon} size={19} />
          </span>
          <span className="min-w-0">
            <strong className="block text-sm leading-tight">{label}</strong>
            <span className="mt-0.5 block text-[13px] leading-tight break-words text-subtle">
              {detalle}
            </span>
          </span>
        </Link>
      ))}
    </nav>
  );
}
