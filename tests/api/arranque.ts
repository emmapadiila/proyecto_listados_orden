/** Compila la aplicación en modo servidor y la arranca con el Supabase local en marcha. */
import { execFileSync, spawn } from "node:child_process";
import type { TestProject } from "vitest/node";

const PUERTO = 3100;

export interface Entorno {
  app: string;
  supabase: string;
  publica: string;
  secreta: string;
  correo: string;
  base: string;
}

declare module "vitest" {
  export interface ProvidedContext {
    entorno: Entorno;
  }
}

export default async function arrancar(proyecto: TestProject) {
  const salida = execFileSync(
    process.execPath,
    ["node_modules/supabase/dist/supabase.js", "status", "-o", "json"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  );
  const estado = JSON.parse(salida.slice(salida.indexOf("{"))) as Record<string, string>;
  const entorno: Entorno = {
    app: `http://localhost:${PUERTO}`,
    supabase: estado.API_URL!,
    publica: estado.PUBLISHABLE_KEY!,
    secreta: estado.SECRET_KEY!,
    correo: estado.MAILPIT_URL ?? estado.INBUCKET_URL!,
    base: estado.DB_URL!,
  };
  if (!["127.0.0.1", "localhost"].includes(new URL(entorno.supabase).hostname)) {
    throw new Error("Estas pruebas solo se ejecutan contra un Supabase local.");
  }
  process.env.PRUEBAS_DB_URL = entorno.base;

  // El modo se fija al compilar. Deja `.next` en modo servidor.
  execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], {
    stdio: ["ignore", "ignore", "inherit"],
    env: { ...process.env, NEXT_PUBLIC_DATOS: "servidor" },
  });

  const servidor = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(PUERTO)],
    {
      stdio: ["ignore", "ignore", "inherit"],
      env: {
        ...process.env,
        APP_URL: entorno.app,
        // Las pruebas envían cientos de solicitudes desde la misma dirección.
        LIMITE_SOLICITUDES: "no",
        SUPABASE_URL: entorno.supabase,
        SUPABASE_PUBLISHABLE_KEY: entorno.publica,
      },
    },
  );
  for (let intento = 0; ; intento++) {
    const lista = await fetch(`${entorno.app}/api/auth/sesion`).then(
      ({ status }) => status === 401,
      () => false,
    );
    if (lista) break;
    if (intento === 100 || servidor.exitCode !== null) {
      servidor.kill();
      throw new Error("La aplicación no arrancó.");
    }
    await new Promise((seguir) => setTimeout(seguir, 200));
  }
  proyecto.provide("entorno", entorno);
  return () => void servidor.kill();
}
