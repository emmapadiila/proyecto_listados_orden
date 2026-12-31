import type { Sesion, SesionApi } from "@/types/api";
import type { Rol } from "@/types/cobros";
import { negocioElegido, pedir } from "./peticiones";

interface SesionServidor {
  usuario: { correo: string };
  espacios: { id: string; nombre: string; responsable: { rol: Rol } }[];
}

async function obtener(): Promise<Sesion> {
  const { usuario, espacios } = await pedir<SesionServidor>("GET", "auth/sesion");
  const negocios = espacios.map(({ id, nombre, responsable }) => ({
    id,
    nombre,
    rol: responsable.rol,
  }));
  const guardado = negocioElegido.leer();
  const negocioId = (negocios.find(({ id }) => id === guardado) ?? negocios[0])?.id;
  // El guardado puede ser de otra cuenta que usó este dispositivo.
  if (guardado !== (negocioId ?? null)) negocioElegido.guardar(negocioId ?? null);
  return { correo: usuario.correo, negocios, negocioId };
}

/** Cuentas de Supabase Auth a través de la API. Las cookies de sesión no son legibles aquí. */
export const sesionRemota: SesionApi = {
  obtener,
  async iniciar(datos) {
    await pedir("POST", "auth/sesion", datos);
    negocioElegido.guardar(null);
  },
  registrar: async (datos) =>
    (await pedir<{ mensaje: string }>("POST", "auth/registro", datos)).mensaje,
  recuperar: async (correo) =>
    (await pedir<{ mensaje: string }>("POST", "auth/recuperacion", { correo })).mensaje,
  cambiarClave: (clave) => pedir("PUT", "auth/clave", { clave }),
  async cerrar() {
    await pedir("DELETE", "auth/sesion");
    negocioElegido.guardar(null);
  },
  async crearNegocio(datos) {
    const { id } = await pedir<{ id: string }>("POST", "espacios", datos);
    negocioElegido.guardar(id);
  },
  elegirNegocio: negocioElegido.guardar,
};
