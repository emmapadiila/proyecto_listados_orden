import { ErrorCifra } from "@/utils/errores";

/**
 * Fallos a propósito, para ver y probar cómo se deshace un cobro. Solo existe en desarrollo y en
 * la compilación de pruebas: en una compilación normal este código se elimina.
 *
 * En la consola del navegador, por ejemplo:
 *   sessionStorage.setItem("cifra-fallos", "lento,rechazo")
 * Cada cobro gasta uno: `rechazo`, `corte` (sin conexión), `lento` (tarda 2 s) u `ok`.
 */
const ACTIVOS =
  process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_SIMULAR_FALLOS === "si";
const CLAVE = "cifra-fallos";

export async function simularFallo(): Promise<void> {
  if (!ACTIVOS) return;
  const [actual, ...resto] = sessionStorage.getItem(CLAVE)?.split(",") ?? [];
  if (!actual) return;
  sessionStorage.setItem(CLAVE, resto.join(","));
  if (actual === "lento") await new Promise((seguir) => setTimeout(seguir, 2_000));
  if (actual === "rechazo") {
    throw new ErrorCifra("regla_incumplida", "Rechazo simulado: el pago no se guardó.");
  }
  if (actual === "corte") {
    throw new ErrorCifra(
      "sin_conexion",
      "No se pudo comprobar si se guardó. Revisa tu internet y vuelve a intentarlo: no se duplicará.",
    );
  }
}
