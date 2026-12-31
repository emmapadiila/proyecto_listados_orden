import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { configServidor } from "@/server/config";
import { registrarError } from "@/server/registro";
import { revisar } from "@/validations/revisar";
import { ErrorApi } from "./errores";
import { comprobarLimite } from "./limite";

const MAXIMO_BYTES = 1_000_000;
const uuid = z.uuid();

export class Peticion {
  constructor(
    readonly request: NextRequest,
    private params: Record<string, string>,
  ) {}

  /** Identificador de la ruta. Uno mal escrito no puede existir. */
  id(nombre = "id") {
    const leido = uuid.safeParse(this.params[nombre]);
    if (!leido.success) {
      throw new ErrorApi(404, "no_encontrado", "No existe o no tienes acceso.");
    }
    return leido.data;
  }

  /** Clave que hace segura la repetición de una solicitud. */
  clave() {
    const leida = uuid.safeParse(this.request.headers.get("idempotency-key"));
    if (!leida.success) {
      throw new ErrorApi(
        400,
        "falta_clave",
        "Falta el encabezado Idempotency-Key con un UUID propio de esta operación.",
      );
    }
    return leida.data;
  }

  async cuerpo<T>(esquema: z.ZodType<T>): Promise<T> {
    if (!this.request.headers.get("content-type")?.startsWith("application/json")) {
      throw new ErrorApi(415, "formato_no_admitido", "Envía los datos como JSON.");
    }
    let datos: unknown;
    try {
      datos = JSON.parse(await leerTexto(this.request));
    } catch (error) {
      if (error instanceof ErrorApi) throw error;
      throw new ErrorApi(400, "datos_invalidos", "El JSON no es válido.");
    }
    return validar(esquema, datos);
  }

  consulta<T>(esquema: z.ZodType<T>): T {
    return validar(esquema, Object.fromEntries(this.request.nextUrl.searchParams));
  }
}

async function leerTexto(request: Request) {
  const partes: Uint8Array[] = [];
  let bytes = 0;
  for await (const parte of request.body ?? []) {
    bytes += parte.byteLength;
    // Lo que sobra se lee sin guardarlo. Ver `descartarCuerpo`.
    if (bytes <= MAXIMO_BYTES) partes.push(parte);
  }
  if (bytes > MAXIMO_BYTES) {
    throw new ErrorApi(413, "demasiado_grande", "Los datos superan 1 MB.");
  }
  return Buffer.concat(partes).toString("utf8");
}

/**
 * Termina de leer un cuerpo que nadie usó, por ejemplo al rechazar la solicitud antes.
 * Si queda a medias, la siguiente solicitud de la misma conexión se cuelga y se corta.
 */
async function descartarCuerpo(request: Request) {
  if (!request.body || request.bodyUsed) return;
  try {
    for await (const parte of request.body) void parte;
  } catch {
    // Quien enviaba se desconectó: ya no hay conexión que cuidar.
  }
}

function validar<T>(esquema: z.ZodType<T>, datos: unknown): T {
  const revision = revisar(esquema, datos);
  if (revision.ok) return revision.datos;
  throw new ErrorApi(400, "datos_invalidos", revision.mensaje, revision.campos);
}

/** Otra página web no puede actuar con la sesión de la persona (CSRF). */
function comprobarOrigen({ headers }: NextRequest) {
  const origen = headers.get("origin");
  if (
    (origen && origen !== configServidor().app.origin) ||
    headers.get("sec-fetch-site") === "cross-site"
  ) {
    throw new ErrorApi(403, "origen_no_permitido", "Solicitud no permitida desde este origen.");
  }
}

function responderError(error: unknown, request: NextRequest) {
  if (error instanceof ErrorApi) {
    const { codigo, message: mensaje, campos, estado, cabeceras } = error;
    return NextResponse.json(
      { error: { codigo, mensaje, campos } },
      { status: estado, headers: cabeceras },
    );
  }
  const { method, nextUrl } = request;
  void registrarError({ origen: "api", ruta: `${method} ${nextUrl.pathname}`, error });
  return NextResponse.json(
    { error: { codigo: "error_interno", mensaje: "No se pudo completar la operación." } },
    { status: 500 },
  );
}

/**
 * Convierte una función en un endpoint. Lo que devuelve se responde como `{ datos }`;
 * sin valor se responde 204. Los errores salen siempre como `{ error }`.
 */
export function ruta(manejador: (peticion: Peticion) => Promise<unknown>, estado = 200) {
  return async (
    request: NextRequest,
    { params }: { params: Promise<Record<string, string>> },
  ): Promise<Response> => {
    let respuesta: Response;
    try {
      comprobarLimite(request);
      if (request.method !== "GET") comprobarOrigen(request);
      const datos = await manejador(new Peticion(request, await params));
      if (datos instanceof Response) respuesta = datos;
      else if (datos === undefined) respuesta = new NextResponse(null, { status: 204 });
      else respuesta = NextResponse.json({ datos }, { status: estado });
    } catch (error) {
      respuesta = responderError(error, request);
    }
    await descartarCuerpo(request);
    respuesta.headers.set("Cache-Control", "private, no-store");
    return respuesta;
  };
}
