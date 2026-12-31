import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { exigirAdministrador } from "@/server/permissions";
import type { Tables } from "@/types/database";
import * as repositorio from "../repositories/responsables";
import type { CambioResponsable, NuevoResponsable } from "../validations/esquemas";

const aResponsable = (r: Tables<"responsables">) => ({
  id: r.id,
  nombre: r.nombre,
  rol: r.rol,
  correo: r.correo,
  activo: r.activo,
  tieneCuenta: r.usuario_id !== null,
  creadoEn: r.creado_en,
});

export const listarResponsables = async (contexto: Contexto) =>
  (await repositorio.listar(contexto)).map(aResponsable);

export async function crearResponsable(contexto: Contexto, datos: NuevoResponsable, clave: string) {
  exigirAdministrador(contexto);
  return { id: await repositorio.insertar(contexto, datos, clave) };
}

export async function cambiarResponsable(contexto: Contexto, id: string, datos: CambioResponsable) {
  exigirAdministrador(contexto);
  return aResponsable(await repositorio.actualizar(contexto, id, datos));
}
