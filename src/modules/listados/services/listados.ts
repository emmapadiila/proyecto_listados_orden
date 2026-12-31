import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { aListado } from "@/modules/espacios/services/adaptador";
import { aCamel } from "@/server/db/camel";
import type { FilaRegistro, ListadoConResumen, Pagina } from "@/types/api";
import { exigirAdministrador } from "@/server/permissions";
import type { Tables } from "@/types/database";
import * as categorias from "../repositories/categorias";
import * as repositorio from "../repositories/listados";
import * as registros from "../repositories/registros";
import type {
  CambioListado,
  DatosDuplicado,
  FiltroListados,
  FiltroRegistros,
  NuevoListado,
} from "../validations/esquemas";

async function conTotales(
  contexto: Contexto,
  listados: Tables<"listados">[],
): Promise<ListadoConResumen[]> {
  if (!listados.length) return [];
  const resumenes = await repositorio.resumir(
    contexto,
    listados.map(({ id }) => id),
  );
  const porListado = new Map(resumenes.map((resumen) => [resumen.listado_id, resumen]));
  return listados.map((listado) => {
    const { personas, total, pagado, debe, confirmado, por_confirmar, sin_entregar } =
      porListado.get(listado.id)!;
    return {
      ...aListado(listado),
      resumen: {
        personas,
        total,
        pagado,
        debe: debe ?? 0,
        confirmado,
        porConfirmar: por_confirmar,
        sinEntregar: sin_entregar,
      },
    };
  });
}

export async function listarListados(contexto: Contexto, filtro: FiltroListados) {
  const pagina = await repositorio.listar(contexto, filtro);
  return { ...pagina, filas: await conTotales(contexto, pagina.filas) };
}

export async function obtenerListado(contexto: Contexto, id: string) {
  const [listado] = await conTotales(contexto, [await repositorio.buscar(contexto, id)]);
  return listado!;
}

export async function listarPersonas(
  contexto: Contexto,
  listadoId: string,
  filtro: FiltroRegistros,
): Promise<Pagina<FilaRegistro>> {
  const pagina = await registros.listar(contexto, listadoId, filtro);
  // Una lista vacía puede ser un filtro sin resultados o un listado que no existe.
  if (!pagina.total) await repositorio.buscar(contexto, listadoId);
  return { ...pagina, filas: pagina.filas.map((fila) => aCamel(fila) as FilaRegistro) };
}

export async function crearListado(contexto: Contexto, datos: NuevoListado, clave: string) {
  return obtenerListado(contexto, await repositorio.insertar(contexto, datos, clave));
}

/** Copia la configuración y, si se pide, las personas. Nunca compras, pagos ni deudas. */
export const duplicarListado = async (
  contexto: Contexto,
  id: string,
  datos: DatosDuplicado,
  clave: string,
) => obtenerListado(contexto, await repositorio.duplicar(contexto, id, datos, clave));

export async function cambiarListado(contexto: Contexto, id: string, datos: CambioListado) {
  await repositorio.actualizar(contexto, id, datos);
  return obtenerListado(contexto, id);
}

export async function archivarListado(contexto: Contexto, id: string, archivar: boolean) {
  exigirAdministrador(contexto);
  await repositorio.archivar(contexto, id, archivar);
  return obtenerListado(contexto, id);
}

export const listarCategorias = categorias.listar;
export const crearCategoria = categorias.insertar;
export const renombrarCategoria = categorias.renombrar;

export async function eliminarCategoria(contexto: Contexto, id: string) {
  exigirAdministrador(contexto);
  await categorias.eliminar(contexto, id);
}
