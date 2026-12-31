import { ErrorCifra } from "@/utils/errores";

const CLAVE_NEGOCIO = "cifra-negocio";
const ESPERA_MAXIMA_MS = 20_000;

/** Negocio elegido en este dispositivo. No es un secreto: el servidor comprueba el acceso. */
export const negocioElegido = {
  leer(): string | null {
    try {
      return localStorage.getItem(CLAVE_NEGOCIO);
    } catch {
      return null;
    }
  },
  guardar(id: string | null) {
    try {
      if (id) localStorage.setItem(CLAVE_NEGOCIO, id);
      else localStorage.removeItem(CLAVE_NEGOCIO);
    } catch {
      // Sin almacenamiento se usa el primer negocio.
    }
  },
};

type Metodo = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface RespuestaError {
  error?: { codigo?: string; mensaje?: string };
}

/**
 * Clave de cada solicitud cuyo resultado se desconoce. Si la conexión falla y la persona
 * vuelve a enviar lo mismo, se repite la clave y el servidor no duplica el registro.
 * Caduca para no confundir el reintento con otro cobro igual hecho más tarde.
 */
const enDuda = new Map<string, { clave: string; vence: number }>();
const VIGENCIA_MS = 10 * 60_000;

/** Cuentas, y consultas que son POST solo por el tamaño de sus datos. */
const SIN_CLAVE = /^(?:auth\/|dinero$|listados\/[^/]+\/importaciones\/revision$)/;

function claveDe(huella: string) {
  const previa = enDuda.get(huella);
  if (previa && previa.vence > Date.now()) return previa.clave;
  const clave = crypto.randomUUID();
  enDuda.set(huella, { clave, vence: Date.now() + VIGENCIA_MS });
  return clave;
}

/** En un navegador sin `any` no se cancela, y la respuesta que sobra se descarta igual. */
function conLimite(senal?: AbortSignal) {
  const limite = AbortSignal.timeout(ESPERA_MAXIMA_MS);
  return senal && "any" in AbortSignal ? AbortSignal.any([senal, limite]) : limite;
}

/** Solicitud a la API de Cifra. Devuelve `datos` o lanza un `ErrorCifra`. */
export async function pedir<T = void>(
  metodo: Metodo,
  ruta: string,
  cuerpo?: unknown,
  senal?: AbortSignal,
): Promise<T> {
  const negocio = negocioElegido.leer();
  const texto = cuerpo === undefined ? undefined : JSON.stringify(cuerpo);
  // Las cuentas no usan clave: así una contraseña nunca queda en este mapa.
  const conClave = metodo !== "GET" && !SIN_CLAVE.test(ruta);
  const huella = [negocio, metodo, ruta, texto].join("\n");

  let respuesta: Response;
  let datos: (RespuestaError & { datos?: T }) | null;
  try {
    respuesta = await fetch(`/api/${ruta}`, {
      method: metodo,
      body: texto,
      cache: "no-store",
      credentials: "same-origin",
      headers: {
        ...(texto !== undefined && { "Content-Type": "application/json" }),
        ...(conClave && { "Idempotency-Key": claveDe(huella) }),
        ...(negocio && { "X-Espacio-Id": negocio }),
      },
      signal: conLimite(senal),
    });
    datos = respuesta.status === 204 ? null : await respuesta.json();
  } catch {
    // La abandonó quien la pidió: no es un fallo de la conexión.
    if (senal?.aborted) throw senal.reason;
    throw new ErrorCifra(
      "sin_conexion",
      !conClave
        ? "No hay conexión con el servidor. Revisa tu internet."
        : "No se pudo comprobar si se guardó. Revisa tu internet y vuelve a intentarlo: no se duplicará.",
    );
  }
  // Un 5xx deja la duda de si el cambio se aplicó.
  if (respuesta.status < 500) enDuda.delete(huella);
  if (respuesta.ok) return datos?.datos as T;

  const { codigo = "error_interno", mensaje } = datos?.error ?? {};
  throw new ErrorCifra(codigo, mensaje ?? "No se pudo completar la operación.");
}
