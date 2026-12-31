import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { aCamel } from "@/server/db/camel";
import * as repositorio from "../repositories/prestamos";
import type { FiltroPrestamos } from "../validations/esquemas";

/** Préstamos por persona, primero los que se deben devolver antes. */
export async function listarPrestamos(contexto: Contexto, filtro: FiltroPrestamos) {
  const pagina = await repositorio.listar(contexto, filtro);
  return { ...pagina, filas: pagina.filas.map(aCamel) };
}
