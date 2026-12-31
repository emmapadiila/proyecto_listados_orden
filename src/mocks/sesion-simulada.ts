import type { SesionApi } from "@/types/api";
import { ErrorCifra } from "@/utils/errores";
import { apiSimulada, guardar } from "./api-simulada";
import { estadoDemo } from "./estado-demo";
import { crearNegocio } from "./operaciones";

const NEGOCIO = "demo";
const esperar = () => new Promise((resolver) => setTimeout(resolver, 180));

/**
 * Recorrido de cuentas para la demostración. No comprueba contraseñas, no crea cuentas
 * y no envía correos: las pantallas lo avisan.
 */
export const sesionSimulada: SesionApi = {
  async obtener() {
    const estado = estadoDemo.leer();
    if (estado === "cerrada" || estado === "cuenta-nueva") {
      throw new ErrorCifra("sin_sesion", "Inicia sesión para continuar.");
    }
    const correo = "Sesión de demostración";
    if (estado === "sin-negocio") return { correo, negocios: [] };
    const { nombre, responsables, responsableActivoId } = await apiSimulada.obtenerNegocio();
    const rol = responsables.find(({ id }) => id === responsableActivoId)?.rol ?? "Administrador";
    return { correo, negocios: [{ id: NEGOCIO, nombre, rol }], negocioId: NEGOCIO };
  },
  async iniciar() {
    await esperar();
    estadoDemo.guardar(estadoDemo.leer() === "cuenta-nueva" ? "sin-negocio" : "abierta");
  },
  async registrar() {
    await esperar();
    estadoDemo.guardar("cuenta-nueva");
    return "Demostración: no se creó ninguna cuenta ni se envió un correo. Ya puedes iniciar sesión.";
  },
  async recuperar() {
    await esperar();
    return "Demostración: no se envió ningún correo. Con cuentas reales, recibirías un enlace.";
  },
  async cambiarClave() {
    await esperar();
  },
  async cerrar() {
    await esperar();
    estadoDemo.guardar("cerrada");
  },
  async crearNegocio(datos) {
    await esperar();
    guardar(crearNegocio(datos));
    estadoDemo.guardar("abierta");
  },
  elegirNegocio() {},
};
