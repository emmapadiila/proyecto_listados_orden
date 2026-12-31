import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { exigirAdministrador } from "@/server/permissions";
import type { Pagina } from "@/types/api";
import type { Movimiento } from "@/types/cobros";
import { tituloCobro } from "@/utils/movimientos";
import * as repositorio from "../repositories/movimientos";
import type { DatosMovimiento, FiltroMovimientos } from "../validations/esquemas";

/** Ingresos y gastos. No incluye entregas internas ni préstamos. */
export async function listarMovimientos(
  contexto: Contexto,
  filtro: FiltroMovimientos,
): Promise<Pagina<Movimiento>> {
  const pagina = await repositorio.buscar(contexto, filtro);
  return {
    ...pagina,
    filas: pagina.filas.map(({ id, tipo, titulo, monto, fecha, listado_id, registro_id }) => ({
      id,
      tipo,
      titulo: registro_id ? tituloCobro(tipo, titulo) : titulo,
      monto,
      fecha,
      listadoId: listado_id ?? undefined,
      registroId: registro_id ?? undefined,
    })),
  };
}

/** Saldo de siempre y totales por día desde el indicado. */
export const obtenerCaja = repositorio.resumirCaja;

export const registrarMovimiento = async (
  contexto: Contexto,
  datos: DatosMovimiento,
  clave: string,
) => ({ id: await repositorio.insertar(contexto, datos, clave) });

export async function anularMovimiento(contexto: Contexto, id: string, motivo: string) {
  exigirAdministrador(contexto);
  await repositorio.anular(contexto, id, motivo);
}
