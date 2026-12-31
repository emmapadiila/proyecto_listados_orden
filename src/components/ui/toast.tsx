"use client";

import { useEffect, useRef } from "react";
import { Icon } from "./icon";

export interface Aviso {
  id: number;
  texto: string;
  tono?: "error";
}

const DURACION_MS = 4_400;

export function Toast({ aviso, onClose }: { aviso: Aviso | null; onClose: () => void }) {
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aviso) return;
    // Como popover queda por encima de las ventanas modales abiertas.
    caja.current?.hidePopover();
    caja.current?.showPopover();
    const espera = window.setTimeout(onClose, DURACION_MS);
    return () => window.clearTimeout(espera);
  }, [aviso, onClose]);

  return (
    <>
      <div role="status" className="sr-only">
        {aviso?.texto}
      </div>
      {aviso && (
        <div
          key={aviso.id}
          ref={caja}
          popover="manual"
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-3 top-auto bottom-[calc(5.6rem+env(safe-area-inset-bottom))] mx-auto w-fit max-w-[calc(100%-1.5rem)] animate-toast border-0 bg-transparent p-0 lg:bottom-6"
        >
          <p className="flex items-center gap-2 rounded-xl bg-plum px-4 py-3 text-sm font-semibold text-white shadow-float">
            <Icon name={aviso.tono === "error" ? "info" : "check"} size={18} />
            {aviso.texto}
          </p>
        </div>
      )}
    </>
  );
}
