import "server-only";
import type { z } from "zod";
import { noEncontrado, traducirErrorBase } from "@/server/http/errores";
import type { Json } from "@/types/database";

interface Respuesta<T> {
  data: T;
  error: { code: string; message: string } | null;
  count?: number | null;
}

const INTENTOS = 3;
const REPETIBLES = new Set(["40001", "40P01"]);

async function pedir<T>(consulta: () => PromiseLike<Respuesta<T>>): Promise<Respuesta<T>> {
  for (let intento = 1; ; intento++) {
    const respuesta = await consulta();
    // PostgreSQL ya deshizo la transacción en conflicto: repetirla es seguro.
    if (!respuesta.error || !REPETIBLES.has(respuesta.error.code) || intento === INTENTOS) {
      return respuesta;
    }
    await new Promise((seguir) => setTimeout(seguir, 50 * intento + Math.random() * 50));
  }
}

/** Ejecuta una consulta y devuelve sus datos, o lanza un error apto para la persona. */
export async function ejecutar<T>(
  consulta: () => PromiseLike<Respuesta<T>>,
): Promise<NonNullable<T>> {
  const { data, error } = await pedir(consulta);
  if (error) throw traducirErrorBase(error);
  // En las funciones sin resultado, `data` es null y no se usa.
  return data as NonNullable<T>;
}

/** Como `ejecutar`, para una fila que debe existir. */
export async function ejecutarUna<T>(
  consulta: () => PromiseLike<Respuesta<T>>,
): Promise<NonNullable<T>> {
  const fila = await ejecutar(consulta);
  if (!fila) throw noEncontrado();
  return fila;
}

export interface Pagina {
  pagina: number;
  porPagina: number;
}

export interface Paginado<T> extends Pagina {
  filas: T[];
  total: number;
}

/**
 * Para las funciones de PostgreSQL que devuelven un JSON. Si la base y el código no coinciden,
 * falla aquí con el campo exacto en el registro de errores, y la persona recibe un 500.
 */
export async function ejecutarJson<T>(
  esquema: z.ZodType<T>,
  consulta: () => PromiseLike<Respuesta<Json>>,
): Promise<T> {
  return esquema.parse(await ejecutarUna(consulta));
}

/** Como `ejecutarJson`, cuando el JSON es una página con su total. */
export async function ejecutarBusqueda<T extends { filas: unknown[]; total: number }>(
  { pagina, porPagina }: Pagina,
  esquema: z.ZodType<T>,
  consulta: (rango: { p_desde: number; p_limite: number }) => PromiseLike<Respuesta<Json>>,
): Promise<T & Pagina> {
  const rango = { p_desde: (pagina - 1) * porPagina, p_limite: porPagina };
  return { ...(await ejecutarJson(esquema, () => consulta(rango))), pagina, porPagina };
}

/** La consulta recibe el primer y el último índice, y debe pedir `count: "exact"`. */
export async function ejecutarPagina<T>(
  { pagina, porPagina }: Pagina,
  consulta: (desde: number, hasta: number) => PromiseLike<Respuesta<T[] | null>>,
): Promise<Paginado<T>> {
  const desde = (pagina - 1) * porPagina;
  const { data, error, count } = await pedir(() => consulta(desde, desde + porPagina - 1));
  // PGRST103: la página pedida está después de la última.
  if (error && error.code !== "PGRST103") throw traducirErrorBase(error);
  return { filas: data ?? [], pagina, porPagina, total: count ?? 0 };
}
