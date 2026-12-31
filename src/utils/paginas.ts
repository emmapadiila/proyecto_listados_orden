import type { InfiniteData } from "@tanstack/react-query";
import type { FilaRegistro, Pagina } from "@/types/api";
import { normalizar } from "./texto";

const MAXIMO_POR_PAGINA = 200;

export const paginaSiguiente = ({ pagina, porPagina, total }: Pagina<unknown>) =>
  pagina * porPagina < total ? pagina + 1 : undefined;

/** Lee todas las páginas, una tras otra. Para compartir y exportar. */
export async function reunirPaginas<T>(
  leer: (pagina: { pagina: number; porPagina: number }) => Promise<Pagina<T>>,
): Promise<T[]> {
  const filas: T[] = [];
  for (let pagina: number | undefined = 1; pagina;) {
    const leida: Pagina<T> = await leer({ pagina, porPagina: MAXIMO_POR_PAGINA });
    filas.push(...leida.filas);
    pagina = paginaSiguiente(leida);
  }
  return filas;
}

/** Une las páginas. Si algo cambió entre una y otra, una fila puede venir repetida. */
export function unirPaginas<T>(paginas: Pagina<T>[] | undefined, idDe: (fila: T) => string): T[] {
  const filas = new Map<string, T>();
  for (const pagina of paginas ?? []) {
    for (const fila of pagina.filas) if (!filas.has(idDe(fila))) filas.set(idDe(fila), fila);
  }
  return [...filas.values()];
}

export type PaginasRegistros = InfiniteData<Pagina<FilaRegistro>, number>;

/**
 * Cambia una sola persona en las páginas ya leídas. `fila` falta si ya no cumple el filtro.
 * Devuelve `null` cuando no se puede saber el resultado sin volver a leer.
 */
export function cambiarFila(
  datos: PaginasRegistros,
  registroId: string,
  fila: FilaRegistro | undefined,
): PaginasRegistros | null {
  const ultima = datos.pages.at(-1);
  if (!ultima) return null;
  const estaba = datos.pages.some(({ filas }) => filas.some((f) => f.registroId === registroId));
  if (estaba && fila) {
    return {
      ...datos,
      pages: datos.pages.map((pagina) => ({
        ...pagina,
        filas: pagina.filas.map((otra) => (otra.registroId === registroId ? fila : otra)),
      })),
    };
  }
  // Quitar o añadir una fila mueve las páginas que faltan por leer.
  if (paginaSiguiente(ultima)) return null;
  if (!estaba && !fila) return datos;

  const pages = datos.pages.map((pagina) => ({
    ...pagina,
    total: pagina.total + (fila ? 1 : -1),
    filas: pagina.filas.filter((otra) => otra.registroId !== registroId),
  }));
  if (fila) {
    const clave = normalizar(fila.cliente);
    const esPosterior = (otra: FilaRegistro) => normalizar(otra.cliente) > clave;
    const destino = pages.find(({ filas }) => filas.some(esPosterior)) ?? pages.at(-1)!;
    const lugar = destino.filas.findIndex(esPosterior);
    destino.filas.splice(lugar < 0 ? destino.filas.length : lugar, 0, fila);
  }
  return { ...datos, pages };
}
