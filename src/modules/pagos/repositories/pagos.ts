import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { ejecutar, ejecutarBusqueda, ejecutarPagina, ejecutarUna } from "@/server/db/ejecutar";
import type { DatosAjuste, DatosPago, FiltroPagos } from "../validations/esquemas";
import { respuestaPagos } from "../validations/respuestas";

export const buscarVarios = ({ db, espacioId }: Contexto, filtro: FiltroPagos) =>
  ejecutarBusqueda(filtro, respuestaPagos, (rango) =>
    db.rpc("buscar_pagos", {
      ...rango,
      p_espacio_id: espacioId,
      p_texto: filtro.q,
      p_tipo: filtro.tipo,
      p_metodo_id: filtro.metodoId,
      p_receptor_id: filtro.receptorId,
      p_registro_id: filtro.registroId,
      p_listado_id: filtro.listadoId,
      p_cliente_id: filtro.clienteId,
    }),
  );

/** Por el estado de la entrega, incluidos los anulados. */
export const listarPorEstado = ({ db, espacioId }: Contexto, filtro: FiltroPagos) =>
  ejecutarPagina(filtro, (desde, hasta) => {
    let consulta = db
      .from("historial_pagos")
      .select("*", { count: "exact" })
      .eq("espacio_id", espacioId)
      .order("fecha", { ascending: false })
      .order("pago_id")
      .range(desde, hasta);
    if (filtro.registroId) consulta = consulta.eq("registro_id", filtro.registroId);
    if (filtro.listadoId) consulta = consulta.eq("listado_id", filtro.listadoId);
    if (filtro.clienteId) consulta = consulta.eq("cliente_id", filtro.clienteId);
    if (filtro.receptorId) consulta = consulta.eq("receptor_id", filtro.receptorId);
    if (filtro.estado) consulta = consulta.eq("estado_entrega", filtro.estado);
    return consulta;
  });

export const buscar = ({ db, espacioId }: Contexto, id: string) =>
  ejecutarUna(() =>
    db.from("historial_pagos").select().eq("espacio_id", espacioId).eq("pago_id", id).maybeSingle(),
  );

export const insertar = (
  { db }: Contexto,
  registroId: string,
  { monto, saldo, metodo, receptorId, fecha }: DatosPago,
  clave: string,
) =>
  ejecutar(() =>
    db.rpc("registrar_pago", {
      p_registro_id: registroId,
      // null paga todo el saldo; el tipo generado no lo contempla.
      p_monto: monto as number,
      p_metodo: metodo,
      p_receptor_id: receptorId,
      p_clave: clave,
      p_fecha: fecha,
      p_saldo: saldo,
    }),
  );

export const anular = ({ db }: Contexto, id: string, motivo: string) =>
  ejecutar(() => db.rpc("anular_pago", { p_pago_id: id, p_motivo: motivo }));

export const ajustar = (
  { db }: Contexto,
  id: string,
  { tipo, monto, motivo }: DatosAjuste,
  clave: string,
) =>
  ejecutar(() =>
    db.rpc("registrar_ajuste", {
      p_pago_id: id,
      p_tipo: tipo,
      p_monto: monto,
      p_motivo: motivo,
      p_clave: clave,
    }),
  );
