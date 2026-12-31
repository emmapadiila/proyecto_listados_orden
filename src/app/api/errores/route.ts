import { z } from "zod";
import { ruta } from "@/server/http/ruta";
import { registrarError } from "@/server/registro";

const reporte = z.strictObject({
  tipo: z.string().max(80),
  mensaje: z.string().max(2_000),
  ruta: z.string().max(200),
  digest: z.string().max(80).optional(),
});

/** Fallos de la interfaz en el dispositivo de una persona. No necesita sesión: puede fallar antes. */
export const POST = ruta(async (p) => {
  const { tipo, mensaje, ruta: pagina, digest } = await p.cuerpo(reporte);
  const error = Object.assign(new Error(mensaje, { cause: tipo }), { name: tipo, stack: "" });
  await registrarError({ origen: "navegador", ruta: pagina, codigo: digest, error });
});
