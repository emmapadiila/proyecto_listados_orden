import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { ejecutar, ejecutarUna } from "@/server/db/ejecutar";
import type { CambioResponsable, NuevoResponsable } from "../validations/esquemas";

export const listar = ({ db, espacioId }: Contexto) =>
  ejecutar(() =>
    db.from("responsables").select().eq("espacio_id", espacioId).order("creado_en").order("id"),
  );

export const insertar = ({ db, espacioId }: Contexto, datos: NuevoResponsable, clave: string) =>
  ejecutar(() =>
    db.rpc("crear_responsable", {
      p_espacio_id: espacioId,
      p_nombre: datos.nombre,
      p_rol: datos.rol,
      p_correo: datos.correo ?? "",
      p_clave: clave,
    }),
  );

export const actualizar = ({ db, espacioId }: Contexto, id: string, datos: CambioResponsable) =>
  ejecutarUna(() =>
    db
      .from("responsables")
      .update(datos)
      .eq("espacio_id", espacioId)
      .eq("id", id)
      .select()
      .maybeSingle(),
  );
