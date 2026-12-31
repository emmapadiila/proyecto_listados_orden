"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { SIN_CANCELAR } from "@/hooks/cache";
import { mensajeDe } from "@/utils/errores";
import { Notice } from "./badge";
import { Button } from "./button";
import { EmptyState } from "./empty-state";

/** Lo que esta lista necesita de una consulta paginada. */
interface Consulta {
  filas: unknown[];
  isPending: boolean;
  isError: boolean;
  error: Error | null;
  data?: unknown;
  isPlaceholderData: boolean;
  hasNextPage: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  fetchNextPage: (opciones: typeof SIN_CANCELAR) => unknown;
  refetch: () => unknown;
}

/** Estados de una lista que se lee por partes. Pide la siguiente al acercarse al final. */
export function ListaProgresiva({
  consulta,
  vacio,
  children,
  esqueleto = <EsqueletoFilas />,
}: {
  consulta: Consulta;
  /** Cuando no hay nada que mostrar. */
  vacio: ReactNode;
  children: ReactNode;
  esqueleto?: ReactNode;
}) {
  const { isPending, isError, error, data, hasNextPage, isFetchingNextPage, fetchNextPage } =
    consulta;
  const final = useRef<HTMLDivElement>(null);
  // Si se está leyendo otra vez, espera: pedir más a la vez dejaría las páginas de antes.
  const puedeSeguir = hasNextPage && !consulta.isFetching && !consulta.isFetchNextPageError;

  useEffect(() => {
    const elemento = final.current;
    if (!elemento || !puedeSeguir) return;
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (entrada?.isIntersecting) void fetchNextPage(SIN_CANCELAR);
      },
      { rootMargin: "600px" },
    );
    observador.observe(elemento);
    return () => observador.disconnect();
  }, [puedeSeguir, fetchNextPage]);

  if (isPending) return esqueleto;
  if (isError && !data) {
    return <ErrorLectura error={error} onReintentar={() => void consulta.refetch()} />;
  }
  if (!consulta.filas.length) return vacio;
  return (
    <div
      aria-busy={consulta.isPlaceholderData}
      className={`transition-opacity ${consulta.isPlaceholderData ? "opacity-55" : ""}`}
    >
      {children}
      {hasNextPage && (
        <div ref={final} className="grid justify-items-center gap-2 p-4">
          {consulta.isFetchNextPageError && (
            <Notice tone="warn" role="alert">
              No se pudo cargar el resto. {mensajeDe(error)}
            </Notice>
          )}
          <Button disabled={isFetchingNextPage} onClick={() => void fetchNextPage(SIN_CANCELAR)}>
            {isFetchingNextPage ? "Cargando…" : "Cargar más"}
          </Button>
        </div>
      )}
    </div>
  );
}

export function ErrorLectura({
  error,
  onReintentar,
}: {
  error: unknown;
  onReintentar: () => void;
}) {
  return (
    <div role="alert">
      <EmptyState
        icon="info"
        title="No se pudieron cargar los datos"
        description={mensajeDe(error)}
      >
        <Button onClick={onReintentar}>Reintentar</Button>
      </EmptyState>
    </div>
  );
}

export function EsqueletoFilas({ filas = 5 }: { filas?: number }) {
  return (
    <div role="status" aria-label="Cargando" className="animate-pulse divide-y divide-line">
      {Array.from({ length: filas }, (_, indice) => (
        <div key={indice} className="flex items-center gap-3 px-4 py-3">
          <span className="size-9 shrink-0 rounded-xl bg-line/70" />
          <span className="grid flex-1 gap-2">
            <span className="h-3.5 w-2/5 rounded-full bg-line/80" />
            <span className="h-3 w-3/5 rounded-full bg-line/50" />
          </span>
          <span className="h-4 w-16 rounded-full bg-line/70" />
        </div>
      ))}
    </div>
  );
}
