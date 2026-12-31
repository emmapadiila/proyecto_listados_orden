import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { ejecutarPagina } from "@/server/db/ejecutar";
import type { FiltroPrestamos } from "../validations/esquemas";

export const listar = ({ db, espacioId }: Contexto, filtro: FiltroPrestamos) =>
  ejecutarPagina(filtro, (desde, hasta) => {
    let consulta = db
      .from("saldos_registros")
      .select("*", { count: "exact" })
      .eq("espacio_id", espacioId)
      .eq("clase", "prestamo")
      .order("fecha_devolucion", { nullsFirst: false })
      .order("creado_en")
      .order("registro_id")
      .range(desde, hasta);
    if (filtro.estado === "pendientes") consulta = consulta.gt("debe", 0);
    if (filtro.estado === "pagados") consulta = consulta.eq("debe", 0);
    if (filtro.estado === "vencidos") consulta = consulta.eq("vencido", true);
    return consulta;
  });
