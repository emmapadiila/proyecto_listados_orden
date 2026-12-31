import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { ejecutar, ejecutarPagina } from "@/server/db/ejecutar";
import type { SeccionAuditoria } from "@/types/api";
import type { FiltroAuditoria } from "../validations/esquemas";

const TABLAS: Record<SeccionAuditoria, string[]> = {
  pagos: ["pagos", "ajustes"],
  entregas: ["entregas", "confirmaciones"],
  personas: ["clientes", "registros", "productos"],
  listados: ["listados"],
  movimientos: ["movimientos"],
  ajustes: ["espacios", "responsables", "metodos_pago", "categorias"],
};

export const listar = ({ db, espacioId }: Contexto, filtro: FiltroAuditoria) =>
  ejecutarPagina(filtro, (desde, hasta) => {
    let consulta = db
      .from("auditoria")
      .select("*", { count: "exact" })
      .eq("espacio_id", espacioId)
      .order("creado_en", { ascending: false })
      .order("id")
      .range(desde, hasta);
    if (filtro.seccion) consulta = consulta.in("tabla", TABLAS[filtro.seccion]);
    if (filtro.tabla) consulta = consulta.eq("tabla", filtro.tabla);
    if (filtro.filaId) consulta = consulta.eq("fila_id", filtro.filaId);
    if (filtro.responsableId) consulta = consulta.eq("responsable_id", filtro.responsableId);
    return consulta;
  });

/** Persona y listado de cada registro, para decir de quién es un pago o un producto. */
export const leerRegistros = ({ db }: Contexto, ids: string[]) =>
  ejecutar(() =>
    db.from("saldos_registros").select("registro_id, cliente, listado").in("registro_id", ids),
  );

export const leerAutores = ({ db, espacioId }: Contexto) =>
  ejecutar(() => db.from("responsables").select("id, nombre").eq("espacio_id", espacioId));
