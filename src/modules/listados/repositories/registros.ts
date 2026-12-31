import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { ejecutar, ejecutarPagina, ejecutarUna } from "@/server/db/ejecutar";
import { patron } from "@/server/db/patron";
import type { DatosImportacion, DatosPersona, FiltroRegistros } from "../validations/esquemas";

const COLUMNAS =
  "registro_id, listado_id, cliente_id, cliente, total, pagado, debe, estado_pago, fecha_devolucion, vencido, productos, peso_oz, conceptos, confirmado, por_confirmar, sin_entregar, metodos";

export const buscarSaldo = ({ db, espacioId }: Contexto, registroId: string) =>
  ejecutarUna(() =>
    db
      .from("saldos_registros")
      .select()
      .eq("espacio_id", espacioId)
      .eq("registro_id", registroId)
      .maybeSingle(),
  );

export async function leerDetalle({ db }: Contexto, registroId: string) {
  const [productos, pagos, ajustes, cambios] = await Promise.all([
    ejecutar(() =>
      db.from("productos").select().eq("registro_id", registroId).order("posicion").order("id"),
    ),
    ejecutar(() =>
      db.from("historial_pagos").select().eq("registro_id", registroId).order("fecha"),
    ),
    ejecutar(() =>
      db
        .from("ajustes")
        .select("*, pagos!inner(registro_id)")
        .eq("pagos.registro_id", registroId)
        .order("fecha"),
    ),
    ejecutar(() =>
      db.from("registro_cambios").select().eq("registro_id", registroId).order("creado_en"),
    ),
  ]);
  return { productos, pagos, ajustes, cambios };
}

export const guardar = (
  { db }: Contexto,
  listadoId: string,
  { nombre, productos, fechaDevolucion }: DatosPersona,
  clave: string,
  registroId?: string,
) =>
  ejecutar(() =>
    db.rpc("guardar_persona", {
      p_listado_id: listadoId,
      p_nombre: nombre,
      p_productos: productos.map(({ pesoOz, ...producto }) => ({ ...producto, peso_oz: pesoOz })),
      p_clave: clave,
      p_registro_id: registroId,
      p_fecha_devolucion: fechaDevolucion,
    }),
  );

export const fijarDevolucion = ({ db }: Contexto, registroId: string, fecha: string | null) =>
  // El tipo generado no contempla null, que es como se quita la fecha.
  ejecutar(() =>
    db.rpc("fijar_devolucion", { p_registro_id: registroId, p_fecha: fecha as string }),
  );

export const importar = (
  { db }: Contexto,
  listadoId: string,
  { filas, receptorId }: DatosImportacion,
  clave: string,
) =>
  ejecutar(() =>
    db.rpc("importar_personas", {
      p_listado_id: listadoId,
      p_filas: filas.map(({ pesoOz, ...fila }) => ({ ...fila, peso_oz: pesoOz })),
      p_receptor_id: receptorId,
      p_clave: clave,
    }),
  );

export const listar = ({ db, espacioId }: Contexto, listadoId: string, filtro: FiltroRegistros) =>
  ejecutarPagina(filtro, (desde, hasta) => {
    let consulta = db
      .from("filas_registros")
      .select(COLUMNAS, { count: "exact" })
      .eq("espacio_id", espacioId)
      .eq("listado_id", listadoId)
      .order("nombre_normalizado")
      .order("registro_id")
      .range(desde, hasta);
    const { q, estado, metodoId, receptorId, registroId } = filtro;
    if (q) consulta = consulta.like("nombre_normalizado", patron(q));
    if (estado === "deben") consulta = consulta.gt("debe", 0);
    else if (estado === "sin_entregar")
      consulta = consulta.or("sin_entregar.gt.0,por_confirmar.gt.0");
    else if (estado) consulta = consulta.eq("estado_pago", estado);
    if (metodoId) consulta = consulta.contains("metodo_ids", [metodoId]);
    if (receptorId) consulta = consulta.contains("receptor_ids", [receptorId]);
    if (registroId) consulta = consulta.eq("registro_id", registroId);
    return consulta;
  });

/** Nombre y totales de todas las personas de un listado, para compararlas con un texto. */
export async function leerSaldos({ db, espacioId }: Contexto, listadoId: string) {
  const saldos: { nombre: string; total: number; pagado: number }[] = [];
  // PostgREST entrega 1.000 filas como máximo.
  for (let desde = 0; ; desde += 1000) {
    const filas = await ejecutar(() =>
      db
        .from("saldos_registros")
        .select("nombre:cliente, total, pagado")
        .eq("espacio_id", espacioId)
        .eq("listado_id", listadoId)
        .order("registro_id")
        .range(desde, desde + 999),
    );
    saldos.push(...filas);
    if (filas.length < 1000) return saldos;
  }
}
