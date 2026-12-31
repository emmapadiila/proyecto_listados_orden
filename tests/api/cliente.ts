import { inject } from "vitest";
import type { DatosDe } from "./respuestas";

export interface Respuesta {
  estado: number;
  /** Sin tipo a propósito: cada prueba comprueba su forma, o usa `ok()`. */
  datos: unknown;
  error?: { codigo: string; mensaje: string; campos?: Record<string, string> };
  cabeceras: Headers;
}

interface Opciones {
  clave?: string | null;
  cabeceras?: Record<string, string>;
}

/** Un navegador: guarda sus cookies y las envía en cada petición. */
export class Navegador {
  cookies = new Map<string, string>();
  espacioId?: string;

  async pedir(
    metodo: string,
    ruta: string,
    cuerpo?: unknown,
    opciones: Opciones = {},
  ): Promise<Respuesta> {
    const { app } = inject("entorno");
    const respuesta = await fetch(new URL(ruta, app), {
      method: metodo,
      redirect: "manual",
      headers: {
        ...(cuerpo !== undefined && { "content-type": "application/json" }),
        ...(metodo !== "GET" && { origin: app }),
        ...(opciones.clave !== null && {
          "idempotency-key": opciones.clave ?? crypto.randomUUID(),
        }),
        ...(this.espacioId && { "x-espacio-id": this.espacioId }),
        cookie: [...this.cookies].map(([nombre, valor]) => `${nombre}=${valor}`).join("; "),
        ...opciones.cabeceras,
      },
      body: cuerpo === undefined || typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    }).catch((causa: unknown) => {
      throw new Error(`${metodo} ${ruta} se quedó sin respuesta`, { cause: causa });
    });
    for (const cookie of respuesta.headers.getSetCookie()) {
      const [par = "", ...atributos] = cookie.split(";");
      const corte = par.indexOf("=");
      const nombre = par.slice(0, corte);
      if (atributos.some((a) => /^\s*max-age=0$/i.test(a))) this.cookies.delete(nombre);
      else this.cookies.set(nombre, par.slice(corte + 1));
    }
    const texto = await respuesta.text();
    const json: Pick<Respuesta, "error"> & { datos?: unknown } = texto.startsWith("{")
      ? JSON.parse(texto)
      : {};
    return {
      estado: respuesta.status,
      datos: json.datos,
      error: json.error,
      cabeceras: respuesta.headers,
    };
  }

  /**
   * Como `pedir`, pero falla si la respuesta es un error. Devuelve los datos con el
   * tipo que da el servicio de esa ruta. Ver `respuestas.ts`.
   */
  async ok<Metodo extends string, Ruta extends string>(
    metodo: Metodo,
    ruta: Ruta,
    cuerpo?: unknown,
    opciones?: Opciones,
  ): Promise<DatosDe<Metodo, Ruta>> {
    const { estado, datos, error } = await this.pedir(metodo, ruta, cuerpo, opciones);
    if (estado >= 400) throw new Error(`${metodo} ${ruta}: ${estado} ${JSON.stringify(error)}`);
    return datos as DatosDe<Metodo, Ruta>;
  }
}

export const CLAVE = "clave-de-prueba-1";
export const correoNuevo = (nombre: string) => `${nombre}-${crypto.randomUUID()}@example.com`;

/** Crea una cuenta ya confirmada con la API de administración del Supabase local. */
export async function crearCuenta(correo: string) {
  const { supabase, secreta } = inject("entorno");
  const respuesta = await fetch(`${supabase}/auth/v1/admin/users`, {
    method: "POST",
    headers: { apikey: secreta, "content-type": "application/json" },
    body: JSON.stringify({ email: correo, password: CLAVE, email_confirm: true }),
  });
  if (!respuesta.ok) throw new Error(`No se creó la cuenta: ${await respuesta.text()}`);
}

export async function entrar(correo: string) {
  const navegador = new Navegador();
  await navegador.ok("POST", "/api/auth/sesion", { correo, clave: CLAVE });
  return navegador;
}

/** Espera el último correo enviado a esa dirección y devuelve su enlace. */
export async function enlaceDelCorreo(correo: string, asunto: RegExp) {
  const { correo: buzon } = inject("entorno");
  for (let intento = 0; intento < 50; intento++) {
    const { messages } = (await (
      await fetch(`${buzon}/api/v1/search?query=${encodeURIComponent(`to:"${correo}"`)}`)
    ).json()) as { messages: { ID: string; Subject: string }[] };
    const mensaje = messages.find(({ Subject }) => asunto.test(Subject));
    if (mensaje) {
      const { HTML } = (await (await fetch(`${buzon}/api/v1/message/${mensaje.ID}`)).json()) as {
        HTML: string;
      };
      const enlace = /href="([^"]+)"/.exec(HTML)?.[1];
      if (enlace) return enlace.replaceAll("&amp;", "&");
    }
    await new Promise((seguir) => setTimeout(seguir, 100));
  }
  throw new Error("No llegó el correo.");
}
