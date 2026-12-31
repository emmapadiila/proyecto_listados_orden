import "server-only";
import { describirCambio } from "@/modules/espacios/services/adaptador";
import { obtenerNegocio } from "@/modules/espacios/services/espacios";
import { foto } from "@/modules/espacios/validations/respuestas";
import type { Contexto } from "@/server/auth/contexto";
import { aCamel } from "@/server/db/camel";
import * as repositorio from "../repositories/registros";
import type { DatosImportacion, DatosPersona } from "../validations/esquemas";
import { revisarImportacion } from "../validations/importacion";
import { obtenerListado } from "./listados";

/** Una persona dentro de un listado, con productos, pagos, ajustes e historial. */
export async function obtenerRegistro(contexto: Contexto, id: string) {
  const [saldo, { productos, pagos, ajustes, cambios }] = await Promise.all([
    repositorio.buscarSaldo(contexto, id),
    repositorio.leerDetalle(contexto, id),
  ]);
  return {
    ...aCamel(saldo),
    productos: productos.map(aCamel),
    pagos: pagos.map(aCamel),
    ajustes: ajustes.map(({ id, pago_id, tipo, monto, motivo, fecha, registrado_por }) =>
      aCamel({ id, pago_id, tipo, monto, motivo, fecha, registrado_por }),
    ),
    cambios: cambios.map(({ id, creado_en, autor_id, antes, despues }) => ({
      id,
      fecha: creado_en,
      autorId: autor_id,
      texto: describirCambio(foto.parse(antes), foto.parse(despues)),
    })),
  };
}

export const agregarPersona = async (
  contexto: Contexto,
  listadoId: string,
  datos: DatosPersona,
  clave: string,
) => obtenerRegistro(contexto, await repositorio.guardar(contexto, listadoId, datos, clave));

export async function editarPersona(
  contexto: Contexto,
  registroId: string,
  datos: DatosPersona,
  clave: string,
) {
  const { listado_id } = await repositorio.buscarSaldo(contexto, registroId);
  await repositorio.guardar(contexto, listado_id!, datos, clave, registroId);
  return obtenerRegistro(contexto, registroId);
}

export async function cambiarDevolucion(contexto: Contexto, id: string, fecha: string | null) {
  await repositorio.fijarDevolucion(contexto, id, fecha);
  return obtenerRegistro(contexto, id);
}

/** Interpreta un texto pegado y lo compara con el listado. No guarda nada. */
export async function revisarTexto(contexto: Contexto, listadoId: string, texto: string) {
  const [listado, actuales, { metodos }] = await Promise.all([
    obtenerListado(contexto, listadoId),
    repositorio.leerSaldos(contexto, listadoId),
    obtenerNegocio(contexto),
  ]);
  const disponibles = metodos.filter(({ activo }) => activo).map(({ nombre }) => nombre);
  return revisarImportacion(listado, actuales, texto, disponibles);
}

export async function importarPersonas(
  contexto: Contexto,
  listadoId: string,
  datos: DatosImportacion,
  clave: string,
) {
  await repositorio.importar(contexto, listadoId, datos, clave);
  return obtenerListado(contexto, listadoId);
}
