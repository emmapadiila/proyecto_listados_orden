import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { exigirAdministrador } from "@/server/permissions";
import type { EntradaAuditoria, Pagina } from "@/types/api";
import type { Tables } from "@/types/database";
import * as repositorio from "../repositories/auditoria";
import type { FiltroAuditoria } from "../validations/esquemas";
import { describirAuditoria, type CambioAuditado } from "./describir";

type Fila = Tables<"auditoria"> & CambioAuditado;

const registroDe = ({ tabla, fila_id, antes, despues }: Fila) =>
  tabla === "registros" ? fila_id : (((despues ?? antes)?.registro_id as string) ?? undefined);

export async function listarAuditoria(
  contexto: Contexto,
  filtro: FiltroAuditoria,
): Promise<Pagina<EntradaAuditoria>> {
  exigirAdministrador(contexto);
  const pagina = await repositorio.listar(contexto, filtro);
  const filas = pagina.filas as Fila[];
  const ids = [...new Set(filas.map(registroDe).filter((id) => id !== undefined))];
  const [registros, responsables] = await Promise.all([
    ids.length ? repositorio.leerRegistros(contexto, ids) : [],
    repositorio.leerAutores(contexto),
  ]);
  const personas = new Map(
    registros.map(({ registro_id, cliente, listado }) => [registro_id, `${cliente} (${listado})`]),
  );
  const autores = new Map(responsables.map(({ id, nombre }) => [id, nombre]));
  return {
    ...pagina,
    filas: filas.map((fila) => {
      const { titulo, detalle } = describirAuditoria(fila);
      return {
        id: fila.id,
        fecha: fila.creado_en,
        autor: autores.get(fila.responsable_id ?? ""),
        titulo,
        detalle: [personas.get(registroDe(fila) ?? ""), detalle].filter(Boolean).join(" · "),
      };
    }),
  };
}
