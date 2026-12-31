import "server-only";
import { ErrorApi } from "./errores";

const VENTANA_MS = 60_000;
/** Con muchas direcciones distintas a la vez se descartan las vencidas. */
const MAXIMO_CLAVES = 10_000;

/** Solicitudes por minuto. Varias personas de un negocio pueden compartir la misma conexión. */
const LIMITES = { cuentas: 20, errores: 20, avisos: 5, general: 600 };
export type TipoLimite = keyof typeof LIMITES;

const ventanas = new Map<string, { cuenta: number; vence: number }>();

/** Segundos que faltan para poder seguir, o 0 si aún hay margen. */
export function consumir(tipo: TipoLimite, quien: string, ahora = Date.now()): number {
  const clave = `${tipo}:${quien}`;
  let ventana = ventanas.get(clave);
  if (!ventana || ventana.vence <= ahora) {
    if (ventanas.size >= MAXIMO_CLAVES) {
      for (const [otra, { vence }] of ventanas) if (vence <= ahora) ventanas.delete(otra);
      if (ventanas.size >= MAXIMO_CLAVES) ventanas.clear();
    }
    ventana = { cuenta: 0, vence: ahora + VENTANA_MS };
    ventanas.set(clave, ventana);
  }
  ventana.cuenta += 1;
  return ventana.cuenta > LIMITES[tipo] ? Math.ceil((ventana.vence - ahora) / 1000) : 0;
}

/**
 * Freno por dirección IP. La cuenta vive en la memoria de cada instancia: corta a un cliente
 * que insiste, pero la barrera ante un ataque es el cortafuegos (docs/produccion.md).
 */
export function comprobarLimite({ headers, method, nextUrl }: LimitablePeticion) {
  if (process.env.LIMITE_SOLICITUDES === "no") return;
  const { pathname } = nextUrl;
  const esCuenta = pathname.startsWith("/api/auth/") && method !== "GET" && method !== "DELETE";
  const tipo = esCuenta ? "cuentas" : pathname === "/api/errores" ? "errores" : "general";
  // Vercel escribe esta cabecera y descarta la que envíe el cliente.
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "desconocida";
  const espera = consumir(tipo, ip);
  if (espera) {
    throw new ErrorApi(
      429,
      "demasiados_intentos",
      `Hay demasiadas solicitudes seguidas. Espera ${espera} segundos e inténtalo de nuevo.`,
      undefined,
      { "Retry-After": String(espera) },
    );
  }
}

interface LimitablePeticion {
  headers: Pick<Headers, "get">;
  method: string;
  nextUrl: { pathname: string };
}
