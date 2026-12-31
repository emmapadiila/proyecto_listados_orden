import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { ejecutar, ejecutarBusqueda, ejecutarJson } from "@/server/db/ejecutar";
import { leerCop } from "@/utils/dinero";
import type { DatosMovimiento, FiltroMovimientos } from "../validations/esquemas";
import { respuestaCaja, respuestaMovimientos } from "../validations/respuestas";

export const buscar = ({ db, espacioId }: Contexto, filtro: FiltroMovimientos) =>
  ejecutarBusqueda(filtro, respuestaMovimientos, (rango) =>
    db.rpc("buscar_movimientos", {
      ...rango,
      p_espacio_id: espacioId,
      p_texto: filtro.q,
      p_monto: leerCop(filtro.q) || undefined,
      p_tipo: filtro.tipo,
      p_por_monto: filtro.orden === "monto",
      p_dia_desde: filtro.desde,
      p_dia_hasta: filtro.hasta,
    }),
  );

export const resumirCaja = ({ db, espacioId }: Contexto, desde: string) =>
  ejecutarJson(respuestaCaja, () =>
    db.rpc("resumen_caja", { p_espacio_id: espacioId, p_dia_desde: desde }),
  );

export const insertar = (
  { db, espacioId }: Contexto,
  { tipo, titulo, monto }: DatosMovimiento,
  clave: string,
) =>
  ejecutar(() =>
    db.rpc("registrar_movimiento", {
      p_espacio_id: espacioId,
      p_tipo: tipo === "abono" ? "ingreso" : "gasto",
      p_titulo: titulo,
      p_monto: monto,
      p_clave: clave,
    }),
  );

export const anular = ({ db }: Contexto, id: string, motivo: string) =>
  ejecutar(() => db.rpc("anular_movimiento", { p_movimiento_id: id, p_motivo: motivo }));
