import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { aCamel } from "@/server/db/camel";
import { exigirAdministrador } from "@/server/permissions";
import * as repositorio from "../repositories/pagos";
import type { DatosAjuste, DatosPago, FiltroPagos } from "../validations/esquemas";

export async function listarPagos(contexto: Contexto, filtro: FiltroPagos) {
  const listar = filtro.estado ? repositorio.listarPorEstado : repositorio.buscarVarios;
  const pagina = await listar(contexto, filtro);
  return { ...pagina, filas: pagina.filas.map(aCamel) };
}

export const obtenerPago = async (contexto: Contexto, id: string) =>
  aCamel(await repositorio.buscar(contexto, id));

export const registrarPago = async (
  contexto: Contexto,
  registroId: string,
  datos: DatosPago,
  clave: string,
) => obtenerPago(contexto, await repositorio.insertar(contexto, registroId, datos, clave));

export async function anularPago(contexto: Contexto, id: string, motivo: string) {
  exigirAdministrador(contexto);
  await repositorio.anular(contexto, id, motivo);
  return obtenerPago(contexto, id);
}

export async function ajustarPago(
  contexto: Contexto,
  id: string,
  datos: DatosAjuste,
  clave: string,
) {
  exigirAdministrador(contexto);
  await repositorio.ajustar(contexto, id, datos, clave);
  return obtenerPago(contexto, id);
}
