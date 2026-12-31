import "server-only";
import type { Contexto } from "@/server/auth/contexto";
import { ejecutar, ejecutarPagina, ejecutarUna } from "@/server/db/ejecutar";
import { patron } from "@/server/db/patron";
import type {
  CambioListado,
  DatosDuplicado,
  FiltroListados,
  NuevoListado,
} from "../validations/esquemas";

export const listar = ({ db, espacioId }: Contexto, filtro: FiltroListados) =>
  ejecutarPagina(filtro, (desde, hasta) => {
    let consulta = db
      .from("listados")
      .select("*", { count: "exact" })
      .eq("espacio_id", espacioId)
      .order("creado_en", { ascending: false })
      .order("id")
      .range(desde, hasta);
    if (filtro.q) consulta = consulta.like("nombre_normalizado", patron(filtro.q));
    if (filtro.clase) consulta = consulta.eq("clase", filtro.clase);
    if (filtro.categoriaId) consulta = consulta.eq("categoria_id", filtro.categoriaId);
    if (filtro.estado === "activos") consulta = consulta.is("archivado_en", null);
    if (filtro.estado === "archivados") consulta = consulta.not("archivado_en", "is", null);
    return consulta;
  });

export const resumir = ({ db }: Contexto, ids: string[]) =>
  ejecutar(() => db.from("resumen_listados").select().in("listado_id", ids));

export const buscar = ({ db, espacioId }: Contexto, id: string) =>
  ejecutarUna(() =>
    db.from("listados").select().eq("espacio_id", espacioId).eq("id", id).maybeSingle(),
  );

export const insertar = ({ db, espacioId }: Contexto, datos: NuevoListado, clave: string) =>
  ejecutar(() =>
    db.rpc("crear_listado", {
      p_espacio_id: espacioId,
      p_nombre: datos.nombre,
      p_clase: datos.clase,
      p_unidad: datos.unidad,
      p_precio: datos.precio,
      p_categoria_id: datos.categoriaId,
      p_clave: clave,
    }),
  );

export const duplicar = ({ db }: Contexto, id: string, datos: DatosDuplicado, clave: string) =>
  ejecutar(() =>
    db.rpc("duplicar_listado", {
      p_listado_id: id,
      p_nombre: datos.nombre,
      p_con_personas: datos.conPersonas,
      p_clave: clave,
    }),
  );

export const actualizar = ({ db, espacioId }: Contexto, id: string, datos: CambioListado) => {
  const { categoriaId, ...resto } = datos;
  return ejecutarUna(() =>
    db
      .from("listados")
      .update({ ...resto, categoria_id: categoriaId })
      .eq("espacio_id", espacioId)
      .eq("id", id)
      .select()
      .maybeSingle(),
  );
};

export const archivar = ({ db }: Contexto, id: string, archivar: boolean) =>
  ejecutar(() => db.rpc("archivar_listado", { p_listado_id: id, p_archivar: archivar }));
