"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  conFiltros,
  conPagina,
  leerFiltros,
  leerPagina,
  type Campos,
  type Filtros,
} from "@/utils/filtros-url";

const ESPERA_BUSQUEDA_MS = 300;

/** `anotar` deja la dirección anterior en el historial, para volver a ella con «Atrás». */
function irA(busqueda: string, anotar: boolean) {
  const { pathname, search } = window.location;
  if (new URLSearchParams(search).toString() === busqueda) return;
  // Con el historial del navegador, Next.js se entera pero no pide la página otra vez.
  const direccion = busqueda ? `${pathname}?${busqueda}` : pathname;
  if (anotar) window.history.pushState(null, "", direccion);
  else window.history.replaceState(null, "", direccion);
}
const actual = () => new URLSearchParams(window.location.search);

/** Página de la lista en la dirección. La usa `ListaProgresiva`. */
export interface PaginaUrl {
  pagina: number;
  fijar: (pagina: number) => void;
}
const fijar = (pagina: number) => irA(conPagina(actual(), pagina), false);

/**
 * Filtros guardados en la dirección: sobreviven a recargar, se pueden compartir y «Atrás» los
 * deshace. `campos` debe ser una constante fuera del componente.
 */
export function useFiltros<C extends Campos>(campos: C) {
  const parametros = useSearchParams();
  const filtros = useMemo(() => leerFiltros(campos, parametros), [campos, parametros]);
  const cambiar = useCallback(
    (cambios: Partial<Filtros<C>>, anotar = true) =>
      irA(conFiltros(campos, actual(), cambios), anotar),
    [campos],
  );
  const pagina = leerPagina(parametros);
  return { filtros, cambiar, paginaUrl: useMemo((): PaginaUrl => ({ pagina, fijar }), [pagina]) };
}

/**
 * Lo que se escribe en el buscador. Pasa a la dirección al dejar de escribir.
 * Empezar o borrar una búsqueda se anota en el historial; corregirla, no: «Atrás» no va letra a letra.
 */
export function useBusqueda(
  enUrl: string,
  cambiar: (cambios: { buscar: string }, anotar?: boolean) => void,
) {
  const [escrito, setEscrito] = useState(enUrl);
  const [vista, setVista] = useState(enUrl);
  /** Lo último que se envió a la dirección desde aquí y aún no ha vuelto. */
  const [enviada, setEnviada] = useState<string | null>(null);

  if (enUrl !== vista) {
    setVista(enUrl);
    setEnviada(null);
    // Cambió por «Atrás» o por un enlace, no por lo que se está escribiendo.
    if (enUrl !== enviada) setEscrito(enUrl);
  }

  const limpio = escrito.trim();
  useEffect(() => {
    if (limpio === enUrl) return;
    const reloj = window.setTimeout(() => {
      setEnviada(limpio);
      cambiar({ buscar: limpio }, !limpio || !enUrl);
    }, ESPERA_BUSQUEDA_MS);
    return () => window.clearTimeout(reloj);
  }, [limpio, enUrl, cambiar]);

  return [escrito, setEscrito] as const;
}
