import "server-only";
import type { Contexto, Usuario } from "@/server/auth/contexto";
import { noEncontrado } from "@/server/http/errores";
import { exigirAdministrador } from "@/server/permissions";
import * as repositorio from "../repositories/espacios";
import type { CambioEspacio, DatosMetodo, FiltroDetalle } from "../validations/esquemas";
import { aDetalle, aNegocio } from "./adaptador";

export const obtenerNegocio = async (contexto: Contexto) =>
  aNegocio(await repositorio.leerNegocio(contexto), contexto.responsableId);

/** Totales del negocio, separados en ventas y préstamos. */
export const obtenerResumen = repositorio.leerResumen;

/** Un registro, o los de una persona en todos sus listados, con su historial. */
export async function obtenerDetalle(
  contexto: Contexto,
  { pagina, porPagina, ...consulta }: FiltroDetalle,
) {
  const datos = await repositorio.leerRegistros(
    contexto,
    consulta,
    (pagina - 1) * porPagina,
    porPagina,
  );
  if (!datos.total) throw noEncontrado();
  return aDetalle(datos);
}

export const crearEspacio = async (
  usuario: Usuario,
  datos: { nombre: string; responsable: string },
  clave: string,
) => ({ id: await repositorio.insertar(usuario, datos, clave) });

export async function configurarNegocio(contexto: Contexto, cambios: CambioEspacio) {
  exigirAdministrador(contexto);
  await repositorio.configurar(contexto, cambios);
  return obtenerNegocio(contexto);
}

/** Los métodos comunes solo se muestran u ocultan; los propios también se renombran. */
export async function guardarMetodo(contexto: Contexto, datos: DatosMetodo, id?: string) {
  exigirAdministrador(contexto);
  return { id: await repositorio.guardarMetodo(contexto, datos, id) };
}
