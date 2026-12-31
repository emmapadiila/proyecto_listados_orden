import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { configServidor } from "@/server/config";
import { opcionesCookies } from "@/server/db/cliente";

const PUBLICAS = new Set(["/", "/ingresar", "/registro", "/recuperar"]);

/**
 * Lleva a iniciar sesión a quien abre una pantalla sin haber entrado, y renueva la sesión.
 * Es una ayuda para la persona, no la barrera: las pantallas no contienen datos, y cada
 * endpoint comprueba la sesión y los permisos por su cuenta.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (process.env.NEXT_PUBLIC_DATOS !== "servidor" || PUBLICAS.has(pathname)) {
    return NextResponse.next();
  }

  let config: ReturnType<typeof configServidor>;
  try {
    config = configServidor();
  } catch {
    // Sin configurar no se puede saber: la pantalla mostrará el error de la API.
    return NextResponse.next();
  }

  let respuesta = NextResponse.next({ request });
  const db = createServerClient(config.url, config.clavePublica, {
    cookieOptions: opcionesCookies(config.app),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(nuevas, cabeceras) {
        for (const { name, value } of nuevas) request.cookies.set(name, value);
        respuesta = NextResponse.next({ request });
        for (const { name, value, options } of nuevas) respuesta.cookies.set(name, value, options);
        for (const [nombre, valor] of Object.entries(cabeceras)) {
          respuesta.headers.set(nombre, valor);
        }
      },
    },
  });
  const { data, error } = await db.auth.getClaims();
  // Si Supabase no responde, no se expulsa a nadie: la pantalla mostrará el fallo.
  if (data || isAuthRetryableFetchError(error)) return respuesta;

  const destino = new URL("/ingresar", config.app);
  destino.searchParams.set("volver", pathname + search);
  const redireccion = NextResponse.redirect(destino);
  // Conserva el borrado de las cookies de una sesión vencida.
  for (const cookie of respuesta.cookies.getAll()) redireccion.cookies.set(cookie);
  return redireccion;
}

export const config = {
  // Páginas: ni la API, ni los archivos internos, ni los que llevan extensión.
  matcher: ["/((?!api/|_next/|.*\\.[^/]*$).*)"],
};
