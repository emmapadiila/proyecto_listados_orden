import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import {
  ejecutar,
  ejecutarBusqueda,
  ejecutarPagina,
  ejecutarUna,
  type Pagina,
} from "@/server/db/ejecutar";
import type { ConsultaDinero, DatosEntrega, FiltroEntregas } from "../validations/esquemas";
import { respuestaTraslados } from "../validations/respuestas";

export const listarTraslados = ({ db, espacioId }: Contexto, pagina: Pagina) =>
  ejecutarBusqueda(pagina, respuestaTraslados, (rango) =>
    db.rpc("historial_traslados", { ...rango, p_espacio_id: espacioId }),
  );

export const resumirCobradores = ({ db, espacioId }: Contexto) =>
  ejecutar(() =>
    db
      .from("resumen_cobradores")
      .select("responsable_id, recibido, sin_entregar, por_confirmar")
      .eq("espacio_id", espacioId),
  );

export const consultarDinero = (
  { db, espacioId }: Contexto,
  { registroIds, cobradorId }: ConsultaDinero,
) =>
  ejecutar(() =>
    db.rpc("dinero_disponible", {
      p_espacio_id: espacioId,
      p_registro_ids: registroIds,
      p_cobrador_id: cobradorId,
    }),
  );

export const listar = ({ db, espacioId }: Contexto, filtro: FiltroEntregas) =>
  ejecutarPagina(filtro, (desde, hasta) => {
    let consulta = db
      .from("estado_entregas")
      .select("*", { count: "exact" })
      .eq("espacio_id", espacioId)
      .order("fecha", { ascending: false })
      .order("entrega_id")
      .range(desde, hasta);
    if (filtro.estado) consulta = consulta.eq("estado", filtro.estado);
    if (filtro.responsableId) consulta = consulta.eq("registrado_por", filtro.responsableId);
    return consulta;
  });

export const buscar = ({ db, espacioId }: Contexto, id: string) =>
  ejecutarUna(() =>
    db
      .from("estado_entregas")
      .select()
      .eq("espacio_id", espacioId)
      .eq("entrega_id", id)
      .maybeSingle(),
  );

export const leerPartidas = ({ db }: Contexto, entregaId: string) =>
  ejecutar(() => db.from("entrega_partidas").select("pago_id, monto").eq("entrega_id", entregaId));

export const listarConfirmaciones = ({ db, espacioId }: Contexto, pagina: Pagina) =>
  ejecutarPagina(pagina, (desde, hasta) =>
    db
      .from("confirmaciones")
      .select("id, fecha, registrado_por, confirmacion_partidas(pago_id, entrega_id, monto)", {
        count: "exact",
      })
      .eq("espacio_id", espacioId)
      .order("fecha", { ascending: false })
      .order("id")
      .range(desde, hasta),
  );

export const buscarConfirmacion = ({ db, espacioId }: Contexto, id: string) =>
  ejecutarUna(() =>
    db
      .from("confirmaciones")
      .select("id, fecha, registrado_por, confirmacion_partidas(pago_id, entrega_id, monto)")
      .eq("espacio_id", espacioId)
      .eq("id", id)
      .maybeSingle(),
  );

export const mover = (
  { db }: Contexto,
  funcion: "registrar_entrega" | "confirmar_recepcion",
  { registroIds, monto, cobradorId }: DatosEntrega,
  clave: string,
) =>
  ejecutar(() =>
    db.rpc(funcion, {
      // null: todo el dinero del cobrador. El tipo generado no lo contempla.
      p_registro_ids: (registroIds ?? null) as string[],
      p_clave: clave,
      p_monto: monto ?? undefined,
      p_cobrador_id: cobradorId,
    }),
  );

export const anular = ({ db }: Contexto, id: string, motivo: string) =>
  ejecutar(() => db.rpc("anular_entrega", { p_entrega_id: id, p_motivo: motivo }));
