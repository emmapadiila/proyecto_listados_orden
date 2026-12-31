import "server-only";
import { ErrorApi } from "@/server/http/errores";

/** Se lee en cada petición: la aplicación compila y arranca aunque falten variables. */
export function configServidor() {
  const url = process.env.SUPABASE_URL;
  const clavePublica = process.env.SUPABASE_PUBLISHABLE_KEY;
  const app = process.env.APP_URL;
  if (!url || !clavePublica || !app || !URL.canParse(app)) {
    console.error("Faltan SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY o APP_URL.");
    throw new ErrorApi(503, "sin_configurar", "El servicio aún no está configurado.");
  }
  return { url, clavePublica, app: new URL(app) };
}
