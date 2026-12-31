import "server-only";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { z } from "zod";
import { crearCliente, type Db } from "@/server/db/cliente";
import { ejecutar } from "@/server/db/ejecutar";
import { ErrorApi, sinSesion } from "@/server/http/errores";
import type { Peticion } from "@/server/http/ruta";
import type { Rol } from "@/types/cobros";

export interface Usuario {
  db: Db;
  usuarioId: string;
  correo: string;
}

/** Quién hace la petición y en qué negocio. */
export interface Contexto extends Usuario {
  espacioId: string;
  responsableId: string;
  rol: Rol;
}

export async function exigirUsuario(): Promise<Usuario> {
  const db = await crearCliente();
  // getClaims verifica la firma del token; getSession solo leería la cookie.
  const { data, error } = await db.auth.getClaims();
  // Que Supabase no responda no significa que la sesión haya terminado.
  if (isAuthRetryableFetchError(error)) {
    throw new ErrorApi(
      503,
      "autenticacion_no_disponible",
      "No se pudo comprobar tu sesión. Inténtalo de nuevo.",
    );
  }
  if (!data) throw sinSesion();
  return { db, usuarioId: data.claims.sub, correo: data.claims.email ?? "" };
}

export const leerMembresias = ({ db, usuarioId }: Usuario) =>
  ejecutar(() =>
    db
      .from("responsables")
      .select("id, rol, nombre, espacio_id, espacios(nombre)")
      .eq("usuario_id", usuarioId)
      .eq("activo", true)
      .order("creado_en"),
  );

/** Con varios negocios, el encabezado `X-Espacio-Id` indica cuál. */
export async function exigirContexto({ request }: Peticion): Promise<Contexto> {
  const usuario = await exigirUsuario();
  const membresias = await leerMembresias(usuario);
  const pedido = request.headers.get("x-espacio-id");
  if (pedido && !z.uuid().safeParse(pedido).success) {
    throw new ErrorApi(400, "datos_invalidos", "X-Espacio-Id no es válido.");
  }
  if (!pedido && membresias.length > 1) {
    throw new ErrorApi(400, "falta_espacio", "Indica el negocio en el encabezado X-Espacio-Id.");
  }
  const membresia = pedido
    ? membresias.find(({ espacio_id }) => espacio_id === pedido)
    : membresias[0];
  if (!membresia) {
    throw new ErrorApi(403, "sin_espacio", "No perteneces a este negocio o aún no tienes uno.");
  }
  return {
    ...usuario,
    espacioId: membresia.espacio_id,
    responsableId: membresia.id,
    rol: membresia.rol,
  };
}
