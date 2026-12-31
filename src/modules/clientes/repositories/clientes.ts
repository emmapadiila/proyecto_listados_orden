import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { ejecutar, ejecutarBusqueda, ejecutarUna } from "@/server/db/ejecutar";
import type { FiltroClientes } from "../validations/esquemas";
import { respuestaClientes } from "../validations/respuestas";

export const buscar = ({ db, espacioId }: Contexto, filtro: FiltroClientes) =>
  ejecutarBusqueda(filtro, respuestaClientes, (rango) =>
    db.rpc("buscar_clientes", {
      ...rango,
      p_espacio_id: espacioId,
      p_texto: filtro.q,
      p_con_deuda: filtro.conDeuda && filtro.conDeuda === "si",
      p_por_deuda: filtro.orden === "deuda",
    }),
  );

export const obtener = ({ db, espacioId }: Contexto, id: string) =>
  ejecutarUna(() =>
    db
      .from("resumen_clientes")
      .select()
      .eq("espacio_id", espacioId)
      .eq("cliente_id", id)
      .maybeSingle(),
  );

export const leerRegistros = ({ db }: Contexto, clienteId: string) =>
  ejecutar(() =>
    db
      .from("saldos_registros")
      .select()
      .eq("cliente_id", clienteId)
      .order("creado_en", { ascending: false }),
  );
