import { NextResponse } from "next/server";
import { configServidor } from "@/server/config";
import { ruta } from "@/server/http/ruta";

/** Para un vigilante externo: 200 si la aplicación puede trabajar, 503 si no. */
export const GET = ruta(async () => {
  const version = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local";
  if (process.env.NEXT_PUBLIC_DATOS !== "servidor") {
    return { estado: "ok", modo: "demostracion", version };
  }
  const { url, clavePublica } = configServidor();
  const responde = await fetch(`${url}/auth/v1/health`, {
    headers: { apikey: clavePublica },
    cache: "no-store",
    signal: AbortSignal.timeout(5_000),
  }).then(
    ({ ok }) => ok,
    () => false,
  );
  const datos = { estado: responde ? "ok" : "sin_supabase", modo: "servidor", version };
  return NextResponse.json({ datos }, { status: responde ? 200 : 503 });
});
