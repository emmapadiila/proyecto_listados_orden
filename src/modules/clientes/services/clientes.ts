import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { aCamel } from "@/server/db/camel";
import * as repositorio from "../repositories/clientes";

export const buscarClientes = repositorio.buscar;

/** Un cliente con su saldo en cada listado. */
export async function obtenerCliente(contexto: Contexto, id: string) {
  const cliente = await repositorio.obtener(contexto, id);
  const enListados = await repositorio.leerRegistros(contexto, id);
  return { ...aCamel(cliente), enListados: enListados.map(aCamel) };
}
