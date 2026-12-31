"use client";

import { useEffect } from "react";
import { alFallar } from "@/config/api";

/** Reemplaza una pantalla que falló. Los datos guardados no se ven afectados. */
export function PantallaError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => alFallar(error), [error]);
  return (
    <div
      role="alert"
      className="grid min-h-[70dvh] place-content-center justify-items-center gap-3 px-4 text-center"
    >
      <h1 className="font-display text-3xl font-semibold tracking-tight text-plum-deep">
        Algo falló en esta pantalla
      </h1>
      <p className="max-w-sm text-subtle">
        Lo que ya guardaste está a salvo. Inténtalo de nuevo; si continúa, vuelve al inicio.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={retry}
          className="min-h-11 rounded-[14px] bg-linear-to-br from-berry to-plum px-5 text-sm font-extrabold text-white"
        >
          Intentar de nuevo
        </button>
        {/* Carga completa: descarta el estado que pudo causar el fallo. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/listados"
          className="flex min-h-11 items-center rounded-[14px] border border-line bg-paper px-5 text-sm font-bold"
        >
          Ir a mis listados
        </a>
      </div>
    </div>
  );
}
