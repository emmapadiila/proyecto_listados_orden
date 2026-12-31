const INICIO = "/listados";

/** Solo rutas propias: un enlace no puede llevar a la persona a otra web al entrar. */
export function rutaSegura(ruta?: string): string {
  if (!ruta?.startsWith("/")) return INICIO;
  const base = "http://cifra.invalid";
  if (!URL.canParse(ruta, base)) return INICIO;
  const { origin, pathname, search } = new URL(ruta, base);
  // Una ruta que empieza por // se leería como otro dominio.
  return origin === base && !pathname.startsWith("//") && pathname !== "/ingresar"
    ? pathname + search
    : INICIO;
}
