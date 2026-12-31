const CLAVE = "cifra-demo-sesion";

/** Sin valor hay una sesión abierta: la demostración empieza dentro de la aplicación. */
export type EstadoDemo = "abierta" | "cerrada" | "cuenta-nueva" | "sin-negocio";

/** Lo único que la demostración recuerda de la sesión. Nunca guarda correos ni contraseñas. */
export const estadoDemo = {
  leer(): EstadoDemo {
    try {
      return (localStorage.getItem(CLAVE) as EstadoDemo | null) ?? "abierta";
    } catch {
      return "abierta";
    }
  },
  guardar(estado: EstadoDemo) {
    localStorage.setItem(CLAVE, estado);
  },
};
