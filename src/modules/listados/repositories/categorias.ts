import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { ejecutar, ejecutarUna } from "@/server/db/ejecutar";

const COLUMNAS = "id, nombre";

export const listar = ({ db, espacioId }: Contexto) =>
  ejecutar(() =>
    db.from("categorias").select(COLUMNAS).eq("espacio_id", espacioId).order("nombre"),
  );

export const insertar = ({ db, espacioId }: Contexto, nombre: string) =>
  ejecutarUna(() =>
    db.from("categorias").insert({ espacio_id: espacioId, nombre }).select(COLUMNAS).maybeSingle(),
  );

export const renombrar = ({ db, espacioId }: Contexto, id: string, nombre: string) =>
  ejecutarUna(() =>
    db
      .from("categorias")
      .update({ nombre })
      .eq("espacio_id", espacioId)
      .eq("id", id)
      .select(COLUMNAS)
      .maybeSingle(),
  );

export const eliminar = ({ db, espacioId }: Contexto, id: string) =>
  ejecutarUna(() =>
    db
      .from("categorias")
      .delete()
      .eq("espacio_id", espacioId)
      .eq("id", id)
      .select("id")
      .maybeSingle(),
  );
