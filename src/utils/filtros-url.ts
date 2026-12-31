/**
 * Filtros de una lista en la dirección de la página: `/pagos?buscar=Kevin&tipo=abonos&page=2`.
 * La dirección la puede escribir cualquiera, así que lo que no se entiende vale como no puesto.
 */

export interface Campo<T extends string> {
  /** No aparece en la dirección. */
  defecto: T;
  leer(texto: string): T | undefined;
  escribir(valor: T): string;
}

export type Campos = Record<string, Campo<string>>;
/** Los valores que describen unos campos. */
export type Filtros<C> = { [K in keyof C]: C[K] extends Campo<infer V> ? V : never };

/** Igual que en `busqueda`, el esquema de la API. */
export const LARGO_BUSQUEDA = 80;
/** Al abrir un enlace se leen todas esas páginas. Sin límite, un enlace podría pedir miles. */
export const MAXIMO_PAGINA = 20;
const PAGINA = "page";

/** Texto libre. */
export const texto: Campo<string> = {
  defecto: "",
  leer: (valor) => valor.replaceAll("\0", "").trim().slice(0, LARGO_BUSQUEDA).trim(),
  escribir: (valor) => valor,
};

/** Una opción de varias. `nombres` dice cómo se escribe cada una en la dirección. */
export function opcion<const N extends Record<string, string>>(
  defecto: keyof N & string,
  nombres: N,
): Campo<keyof N & string> {
  const claves = Object.keys(nombres) as (keyof N & string)[];
  return {
    defecto,
    leer: (valor) => claves.find((clave) => nombres[clave] === valor),
    escribir: (valor) => nombres[valor] ?? valor,
  };
}

export function leerFiltros<C extends Campos>(campos: C, busqueda: URLSearchParams): Filtros<C> {
  const valores = Object.entries(campos).map(([nombre, campo]) => {
    const escrito = busqueda.get(nombre);
    return [nombre, (escrito === null ? undefined : campo.leer(escrito)) ?? campo.defecto];
  });
  return Object.fromEntries(valores) as Filtros<C>;
}

/** La dirección con esos cambios. Conserva los demás filtros y vuelve a la primera página. */
export function conFiltros<C extends Campos>(
  campos: C,
  busqueda: URLSearchParams,
  cambios: Partial<Filtros<C>>,
): string {
  const nueva = new URLSearchParams(busqueda);
  for (const [nombre, campo] of Object.entries(campos)) {
    const valor: string | undefined = cambios[nombre];
    if (valor === undefined) continue;
    if (valor === campo.defecto) nueva.delete(nombre);
    else nueva.set(nombre, campo.escribir(valor));
  }
  nueva.delete(PAGINA);
  return nueva.toString();
}

/** Hasta qué página estaba leída la lista. */
export function leerPagina(busqueda: URLSearchParams): number {
  const escrita = busqueda.get(PAGINA) ?? "";
  return /^[1-9]\d{0,8}$/.test(escrita) ? Math.min(Number(escrita), MAXIMO_PAGINA) : 1;
}

export function conPagina(busqueda: URLSearchParams, pagina: number): string {
  const nueva = new URLSearchParams(busqueda);
  if (pagina > 1) nueva.set(PAGINA, String(Math.min(pagina, MAXIMO_PAGINA)));
  else nueva.delete(PAGINA);
  return nueva.toString();
}

/** El id, si es de la lista. Uno de otro negocio o eliminado filtraría sin que se viera por qué. */
export const idConocido = (lista: readonly { id: string }[], id: string) =>
  lista.some((elemento) => elemento.id === id) ? id : "";
