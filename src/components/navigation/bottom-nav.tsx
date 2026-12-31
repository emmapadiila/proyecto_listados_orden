"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import { Icon } from "@/components/ui/icon";
import { DESTINOS, estaActivo } from "./rutas";

export function BottomNav({ accion }: { accion: { label: string; onClick: () => void } }) {
  const ruta = usePathname();
  return (
    <nav
      aria-label="Navegación móvil"
      className="fixed bottom-[calc(.65rem+env(safe-area-inset-bottom))] left-1/2 z-30 grid w-[calc(100%-1.5rem)] max-w-[440px] -translate-x-1/2 grid-cols-[1.03fr_.85fr_.86fr_1.6fr_1.05fr] items-center rounded-[24px] border border-line bg-paper px-1.5 py-1.5 shadow-float lg:hidden"
    >
      {DESTINOS.filter(({ icon }) => icon !== "more").map((destino, indice) => {
        const actual = estaActivo(destino, ruta);
        return (
          <Fragment key={destino.href}>
            {indice === 2 && (
              <button
                type="button"
                onClick={accion.onClick}
                aria-label={accion.label}
                className="mx-auto grid size-[46px] place-items-center rounded-[16px] bg-linear-to-br from-berry to-plum text-vanilla shadow-card transition active:scale-95"
              >
                <Icon name="plus" size={24} />
              </button>
            )}
            <Link
              href={destino.href}
              aria-current={actual ? "page" : undefined}
              className={`flex min-h-[49px] min-w-0 flex-col items-center justify-center gap-1 rounded-[14px] text-[13px] leading-none font-bold tracking-tight transition-colors min-[375px]:text-sm ${actual ? "bg-rosewash text-berry" : "text-subtle"}`}
            >
              <Icon name={destino.icon} size={18} />
              {destino.label}
            </Link>
          </Fragment>
        );
      })}
    </nav>
  );
}
