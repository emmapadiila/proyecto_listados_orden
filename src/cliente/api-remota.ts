import type { Anulable, CifraApi } from "@/types/api";
import { codigoDe } from "@/utils/errores";
import { pedir } from "./peticiones";
import { sesionRemota } from "./sesion-remota";

const RECURSOS: Record<Anulable, string> = {
  pago: "pagos",
  entrega: "entregas",
  movimiento: "movimientos",
};

/** Lectura con filtros. Los vacíos no se envían. */
function leer<T>(ruta: string, filtro: object = {}): Promise<T> {
  const consulta = new URLSearchParams();
  for (const [nombre, valor] of Object.entries(filtro)) {
    if (valor !== undefined && valor !== "") consulta.set(nombre, String(valor));
  }
  return pedir<T>("GET", consulta.size ? `${ruta}?${consulta}` : ruta);
}

/** Implementación real de `CifraApi`. Los contratos de cada endpoint están en `docs/api.md`. */
export const apiRemota: CifraApi = {
  async obtenerNegocio() {
    try {
      return await leer("espacio");
    } catch (error) {
      if (!["falta_espacio", "sin_espacio"].includes(codigoDe(error) ?? "")) throw error;
      // Falta elegir negocio, o el elegido ya no está disponible.
      const { negocioId } = await sesionRemota.obtener();
      if (!negocioId) throw error;
      return leer("espacio");
    }
  },
  obtenerResumen: () => leer("resumen"),
  listarListados: (filtro) => leer("listados", filtro),
  obtenerListado: (id) => leer(`listados/${id}`),
  listarRegistros: (listadoId, filtro) => leer(`listados/${listadoId}/registros`, filtro),
  obtenerDetalle: (consulta) => leer("detalle", consulta),
  listarPagos: (filtro) => leer("pagos", filtro),
  listarClientes: (filtro) => leer("clientes", filtro),
  listarCobradores: () => leer("cobradores"),
  listarTraslados: (filtro) => leer("traslados", filtro),
  consultarDinero: (consulta) => pedir("POST", "dinero", consulta),
  listarMovimientos: (filtro) => leer("movimientos", filtro),
  obtenerCaja: (desde) => leer("caja", { desde }),
  revisarImportacion: (listadoId, texto) =>
    pedir("POST", `listados/${listadoId}/importaciones/revision`, { texto }),
  listarAuditoria: (filtro) => leer("auditoria", filtro),

  crearListado: (datos) => pedir("POST", "listados", datos),
  async editarListado(id, datos) {
    await pedir("PATCH", `listados/${id}`, datos);
  },
  duplicarListado: (id, datos) => pedir("POST", `listados/${id}/duplicado`, datos),
  async archivarListado(id, archivar) {
    await pedir(archivar ? "PUT" : "DELETE", `listados/${id}/archivo`);
  },
  async guardarPersona(listadoId, { registroId, fechaDevolucion, ...persona }) {
    const datos = { ...persona, fechaDevolucion: fechaDevolucion ?? undefined };
    if (!registroId) return pedir("POST", `listados/${listadoId}/registros`, datos);
    await pedir("PUT", `registros/${registroId}`, datos);
    if (fechaDevolucion === null) {
      await pedir("PUT", `registros/${registroId}/devolucion`, { fecha: null });
    }
    return { registroId };
  },
  async importarPersonas(listadoId, datos) {
    await pedir("POST", `listados/${listadoId}/importaciones`, datos);
  },
  async registrarPago(registroId, datos) {
    await pedir("POST", `registros/${registroId}/pagos`, datos);
  },
  async ajustarPago(pagoId, datos) {
    await pedir("POST", `pagos/${pagoId}/ajustes`, datos);
  },
  async anular(que, id, motivo) {
    await pedir("POST", `${RECURSOS[que]}/${id}/anulacion`, { motivo });
  },
  async registrarEntrega({ accion, ...datos }) {
    await pedir("POST", accion === "confirmar" ? "confirmaciones" : "entregas", datos);
  },
  async registrarMovimiento(datos) {
    await pedir("POST", "movimientos", datos);
  },
  async guardarResponsable({ id, correo, ...datos }) {
    if (id) await pedir("PATCH", `responsables/${id}`, { ...datos, correo: correo || null });
    else await pedir("POST", "responsables", { ...datos, correo: correo || undefined });
  },
  async guardarCategoria({ id, nombre }) {
    if (id) await pedir("PATCH", `categorias/${id}`, { nombre });
    else await pedir("POST", "categorias", { nombre });
  },
  eliminarCategoria: (id) => pedir("DELETE", `categorias/${id}`),
  async configurarNegocio(cambios) {
    await pedir("PATCH", "espacio", cambios);
  },
  async guardarMetodo({ id, ...datos }) {
    if (id) await pedir("PUT", `metodos/${id}`, datos);
    else await pedir("POST", "metodos", datos);
  },
};
