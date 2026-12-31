"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { ES_DEMO } from "@/config/api";
import type { Responsable } from "@/types/cobros";
import { Brand } from "./brand";
import { DESTINOS, estaActivo } from "./rutas";

export function Sidebar({
  activo,
  onInstalar,
}: {
  activo?: Responsable;
  /** Ausente si la aplicación ya está instalada. */
  onInstalar?: () => void;
}) {
  const ruta = usePathname();
  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-[218px] flex-col overflow-y-auto border-r border-line bg-paper px-4 py-6 lg:flex xl:w-[232px] xl:px-5">
      <div className="px-2">
        <Brand />
      </div>
      <p className="mt-11 px-3 text-xs font-extrabold tracking-[0.13em] text-subtle uppercase">
        Espacio de trabajo
      </p>
      <nav aria-label="Navegación principal" className="mt-3 grid gap-1">
        {DESTINOS.map((destino) => {
          const actual = estaActivo(destino, ruta);
          return (
            <Link
              key={destino.href}
              href={destino.href}
              aria-current={actual ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-[14px] px-3 text-sm font-extrabold transition-colors ${actual ? "bg-linear-to-r from-rosewash to-[#fff0e8] text-berry" : "text-subtle hover:bg-canvas"}`}
            >
              <Icon name={destino.icon} size={19} />
              {destino.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto grid gap-4 pt-6">
        {onInstalar && (
          <button
            type="button"
            onClick={onInstalar}
            className="flex min-h-11 items-center gap-2.5 rounded-xl border border-line px-3 text-sm font-bold transition-colors hover:bg-canvas"
          >
            <Icon name="phone" size={18} />
            Instalar app
          </button>
        )}
        {activo && (
          <Link
            href="/perfil"
            className="flex min-h-11 items-center gap-2.5 border-t border-line pt-4"
          >
            <Avatar name={activo.nombre} />
            <span className="min-w-0">
              <strong className="block text-sm break-words">{activo.nombre}</strong>
              <span className="text-sm text-subtle">
                {activo.rol}
                {ES_DEMO && " · Demo"}
              </span>
            </span>
          </Link>
        )}
      </div>
    </aside>
  );
}
