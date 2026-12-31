import "server-only";
import type { AuthError } from "@supabase/supabase-js";
import { exigirUsuario, leerMembresias } from "@/server/auth/contexto";
import { configServidor } from "@/server/config";
import { crearCliente, type Db } from "@/server/db/cliente";
import { ErrorApi } from "@/server/http/errores";
import type { Confirmacion } from "../validations/esquemas";

const ERRORES: Record<string, [number, string, string]> = {
  invalid_credentials: [
    401,
    "credenciales_invalidas",
    "El correo o la contraseña no son correctos.",
  ],
  email_not_confirmed: [403, "correo_sin_confirmar", "Confirma tu correo antes de entrar."],
  weak_password: [400, "clave_debil", "Elige una contraseña más segura."],
  same_password: [400, "clave_repetida", "La contraseña nueva debe ser distinta."],
  reauthentication_needed: [403, "sesion_antigua", "Vuelve a iniciar sesión para continuar."],
  user_banned: [403, "cuenta_bloqueada", "Esta cuenta está bloqueada."],
  signup_disabled: [403, "registro_cerrado", "El registro está cerrado."],
  over_request_rate_limit: [429, "demasiados_intentos", "Demasiados intentos. Espera un momento."],
  over_email_send_rate_limit: [429, "demasiados_intentos", "Espera antes de pedir otro correo."],
};

function traducir(error: AuthError) {
  const conocido = ERRORES[error.code ?? ""];
  if (conocido) return new ErrorApi(...conocido);
  console.error("Error de autenticación:", error.code, error.status);
  return new ErrorApi(
    503,
    "autenticacion_no_disponible",
    "No se pudo completar. Inténtalo de nuevo.",
  );
}

const urlConfirmacion = (siguiente: string) => {
  const url = new URL("/api/auth/confirmacion", configServidor().app);
  url.searchParams.set("siguiente", siguiente);
  return url.href;
};

/** Une la cuenta con los negocios que la invitaron. Un fallo aquí no debe impedir entrar. */
async function vincular(db: Db) {
  const { error } = await db.rpc("vincular_mi_cuenta");
  if (error) console.error("No se pudo vincular la cuenta:", error.code);
}

export async function registrarCuenta({ correo, clave }: { correo: string; clave: string }) {
  const db = await crearCliente();
  const { error } = await db.auth.signUp({
    email: correo,
    password: clave,
    options: { emailRedirectTo: urlConfirmacion("/") },
  });
  // La respuesta es la misma si el correo ya existe, para no revelar quién tiene cuenta.
  if (error && error.code !== "user_already_exists") throw traducir(error);
  return { mensaje: "Revisa tu correo para confirmar la cuenta." };
}

export async function iniciarSesion({ correo, clave }: { correo: string; clave: string }) {
  const db = await crearCliente();
  const { data, error } = await db.auth.signInWithPassword({ email: correo, password: clave });
  if (error) throw traducir(error);
  await vincular(db);
  return describir({ db, usuarioId: data.user.id, correo });
}

export const obtenerSesion = async () => describir(await exigirUsuario());

async function describir(usuario: Awaited<ReturnType<typeof exigirUsuario>>) {
  const membresias = await leerMembresias(usuario);
  return {
    usuario: { id: usuario.usuarioId, correo: usuario.correo },
    espacios: membresias.map(({ id, nombre, rol, espacio_id, espacios }) => ({
      id: espacio_id,
      nombre: espacios.nombre,
      responsable: { id, nombre, rol },
    })),
  };
}

export async function cerrarSesion() {
  const db = await crearCliente();
  // Solo este dispositivo. Aunque Supabase falle, se borran las cookies.
  await db.auth.signOut({ scope: "local" });
}

export async function pedirRecuperacion(correo: string) {
  const db = await crearCliente();
  const { error } = await db.auth.resetPasswordForEmail(correo, {
    redirectTo: urlConfirmacion("/nueva-clave"),
  });
  if (error) throw traducir(error);
  return { mensaje: "Si el correo tiene una cuenta, recibirás un enlace." };
}

export async function cambiarClave(clave: string) {
  const { db } = await exigirUsuario();
  const { error } = await db.auth.updateUser({ password: clave });
  if (error) throw traducir(error);
}

/** Atiende el enlace del correo. Devuelve a dónde llevar a la persona. */
export async function confirmarEnlace({ code, token_hash, type, siguiente }: Confirmacion) {
  const { app } = configServidor();
  const fallo = new URL("/ingresar?error=enlace", app);
  const db = await crearCliente();
  if (code) {
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (error) return fallo;
  } else if (token_hash && type) {
    const { error } = await db.auth.verifyOtp({ token_hash, type });
    if (error) return fallo;
  } else {
    return fallo;
  }
  await vincular(db);
  // Solo rutas propias: un enlace no puede sacar a la persona a otra web.
  const destino = URL.canParse(siguiente, app) ? new URL(siguiente, app) : app;
  return destino.origin === app.origin ? destino : app;
}
