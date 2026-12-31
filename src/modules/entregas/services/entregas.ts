import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { aCamel } from "@/server/db/camel";
import type { Pagina } from "@/server/db/ejecutar";
import { exigirAdministrador } from "@/server/permissions";
import * as repositorio from "../repositories/entregas";
import type { ConsultaDinero, DatosEntrega, FiltroEntregas } from "../validations/esquemas";

/** Entregas y confirmaciones en una sola lista, de la más reciente a la más antigua. */
export const listarTraslados = repositorio.listarTraslados;

/** Cuánto ha recibido cada responsable y cuánto falta por entregar o confirmar. */
export const listarCobradores = async (contexto: Contexto) =>
  (await repositorio.resumirCobradores(contexto)).map(aCamel);

/** Dinero que quien consulta puede entregar o confirmar. */
export const consultarDinero = async (contexto: Contexto, consulta: ConsultaDinero) =>
  (await repositorio.consultarDinero(contexto, consulta)).map(aCamel);

export async function listarEntregas(contexto: Contexto, filtro: FiltroEntregas) {
  const pagina = await repositorio.listar(contexto, filtro);
  return { ...pagina, filas: pagina.filas.map(aCamel) };
}

export async function obtenerEntrega(contexto: Contexto, id: string) {
  const entrega = await repositorio.buscar(contexto, id);
  const partidas = await repositorio.leerPartidas(contexto, id);
  return { ...aCamel(entrega), partidas: partidas.map(aCamel) };
}

/** Un cobrador informa que entregó dinero. */
export const registrarEntrega = async (contexto: Contexto, datos: DatosEntrega, clave: string) =>
  obtenerEntrega(contexto, await repositorio.mover(contexto, "registrar_entrega", datos, clave));

export async function anularEntrega(contexto: Contexto, id: string, motivo: string) {
  exigirAdministrador(contexto);
  await repositorio.anular(contexto, id, motivo);
  return obtenerEntrega(contexto, id);
}

type FilaConfirmacion = Awaited<ReturnType<typeof repositorio.buscarConfirmacion>>;

const aConfirmacion = ({ confirmacion_partidas, ...resto }: FilaConfirmacion) => ({
  ...aCamel(resto),
  total: confirmacion_partidas.reduce((suma, { monto }) => suma + monto, 0),
  partidas: confirmacion_partidas.map(aCamel),
});

export async function listarConfirmaciones(contexto: Contexto, filtro: Pagina) {
  const pagina = await repositorio.listarConfirmaciones(contexto, filtro);
  return { ...pagina, filas: pagina.filas.map(aConfirmacion) };
}

/** Un administrador confirma que recibió dinero. */
export async function confirmarRecepcion(contexto: Contexto, datos: DatosEntrega, clave: string) {
  exigirAdministrador(contexto);
  const id = await repositorio.mover(contexto, "confirmar_recepcion", datos, clave);
  return aConfirmacion(await repositorio.buscarConfirmacion(contexto, id));
}
