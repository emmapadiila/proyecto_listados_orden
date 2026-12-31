import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { configServidor } from "@/server/config";
import type { Database } from "@/types/database";

export type Db = SupabaseClient<Database>;

/** El navegador no necesita leer la sesión: un script inyectado tampoco podrá. */
export const opcionesCookies = (app: URL) =>
  ({ httpOnly: true, sameSite: "lax", secure: app.protocol === "https:", path: "/" }) as const;

/**
 * Cliente con la sesión de quien hace la petición, para que se apliquen sus políticas RLS.
 * Uno nuevo por petición: compartirlo mezclaría sesiones.
 */
export async function crearCliente(): Promise<Db> {
  const { url, clavePublica, app } = configServidor();
  const almacen = await cookies();
  return createServerClient<Database>(url, clavePublica, {
    cookieOptions: opcionesCookies(app),
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (nuevas) => {
        for (const { name, value, options } of nuevas) almacen.set(name, value, options);
      },
    },
  });
}
