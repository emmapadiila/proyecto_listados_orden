import type { CifraApi, SeccionAuditoria } from "@/types/api";
import { formatoCop } from "@/utils/dinero";
import { ErrorCifra } from "@/utils/errores";
import { nombrePersona, responsableActivo } from "@/utils/saldos";
import { plural } from "@/utils/texto";
import * as consultas from "./consultas";
import type { EspacioDemo } from "./espacio-demo";
import { estadoDemo } from "./estado-demo";
import { simularFallo } from "./fallos-demo";
import { conIdsActuales } from "./id-demo";
import * as operaciones from "./operaciones";
import { crearSemilla } from "./semilla";

const CLAVE = "cifra-demo-v1";
const LATENCIA_MS = 180;
const MAXIMO_AUDITORIA = 300;

const esperar = () => new Promise((resolver) => setTimeout(resolver, LATENCIA_MS));

function leer(): EspacioDemo {
  try {
    const guardado = JSON.parse(
      localStorage.getItem(CLAVE) ?? "null",
      conIdsActuales,
    ) as EspacioDemo | null;
    if (guardado?.responsables?.length && Array.isArray(guardado.registros)) return guardado;
  } catch {
    // Datos dañados o almacenamiento bloqueado: se empieza con los de ejemplo.
  }
  return guardar(crearSemilla(), false);
}

export function guardar(espacio: EspacioDemo, obligatorio = true): EspacioDemo {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(espacio));
  } catch {
    if (obligatorio) {
      throw new Error("No se pudo guardar en este navegador. No se aplicaron los cambios.");
    }
  }
  return espacio;
}

function abrir(): EspacioDemo {
  const estado = estadoDemo.leer();
  if (estado === "cerrada") throw new ErrorCifra("sin_sesion", "Inicia sesión para continuar.");
  if (estado === "sin-negocio") throw new ErrorCifra("sin_espacio", "Aún no tienes un negocio.");
  return leer();
}

type Nota = [seccion: SeccionAuditoria, titulo: string, detalle?: string];

/** Aplica un cambio, lo anota en la auditoría y lo guarda. */
async function aplicar(
  operacion: (espacio: EspacioDemo) => EspacioDemo,
  nota?: Nota | ((espacio: EspacioDemo) => Nota),
) {
  await esperar();
  const antes = leer();
  const despues = operacion(antes);
  if (!nota) return guardar(despues);
  const [seccion, titulo, detalle = ""] = typeof nota === "function" ? nota(antes) : nota;
  const entrada = {
    id: crypto.randomUUID(),
    fecha: new Date().toISOString(),
    autorId: responsableActivo(antes).id,
    seccion,
    titulo,
    detalle,
  };
  const auditoria = [entrada, ...(antes.auditoria ?? [])].slice(0, MAXIMO_AUDITORIA);
  return guardar({ ...despues, auditoria });
}

const personaDe = (espacio: EspacioDemo, registroId: string) =>
  nombrePersona(espacio, espacio.registros.find(({ id }) => id === registroId)?.personaId ?? "");
const listadoDe = (espacio: EspacioDemo, listadoId: string) =>
  espacio.listados.find(({ id }) => id === listadoId)?.nombre ?? "";
const ANULADO = {
  pago: ["pagos", "Pago anulado"],
  entrega: ["entregas", "Entrega anulada"],
  movimiento: ["movimientos", "Movimiento anulado"],
} as const;

/** Backend simulado: guarda en el navegador y responde con una espera breve. */
export const apiSimulada: CifraApi = {
  obtenerNegocio: async () => consultas.negocio(abrir()),
  obtenerResumen: async () => consultas.resumen(abrir()),
  listarListados: async (filtro) => consultas.listados(abrir(), filtro),
  obtenerListado: async (id) => consultas.listado(abrir(), id),
  listarRegistros: async (listadoId, filtro) => consultas.registros(abrir(), listadoId, filtro),
  obtenerDetalle: async (consulta) => consultas.detalle(abrir(), consulta),
  listarPagos: async (filtro) => consultas.pagos(abrir(), filtro),
  listarClientes: async (filtro) => consultas.clientes(abrir(), filtro),
  listarCobradores: async () => consultas.cobradores(abrir()),
  listarTraslados: async (filtro) => consultas.traslados(abrir(), filtro),
  consultarDinero: async (consulta) => consultas.dinero(abrir(), consulta),
  listarMovimientos: async (filtro) => consultas.movimientos(abrir(), filtro),
  obtenerCaja: async (desde) => consultas.caja(abrir(), desde),
  revisarImportacion: async (listadoId, texto) => consultas.revision(abrir(), listadoId, texto),
  listarAuditoria: async (filtro) => consultas.auditoria(abrir(), filtro),

  async crearListado(datos) {
    let id = "";
    await aplicar(
      (espacio) => {
        const creado = operaciones.crearListado(espacio, datos);
        id = creado.listado.id;
        return creado.espacio;
      },
      ["listados", "Listado creado", datos.nombre],
    );
    return { id };
  },
  async editarListado(id, datos) {
    await aplicar(
      (espacio) => operaciones.editarListado(espacio, id, datos),
      ["listados", "Listado cambiado", datos.nombre],
    );
  },
  async duplicarListado(id, datos) {
    let nuevo = "";
    await aplicar(
      (espacio) => {
        const copia = operaciones.duplicarListado(espacio, id, datos);
        nuevo = copia.listado.id;
        return copia.espacio;
      },
      ["listados", "Listado creado", datos.nombre],
    );
    return { id: nuevo };
  },
  async archivarListado(id, archivar) {
    await aplicar(
      (espacio) => operaciones.archivarListado(espacio, id, archivar),
      (espacio) => [
        "listados",
        archivar ? "Listado archivado" : "Listado restaurado",
        listadoDe(espacio, id),
      ],
    );
  },
  async guardarPersona(listadoId, datos) {
    let registroId = "";
    await aplicar(
      (espacio) => {
        const guardada = operaciones.guardarPersona(espacio, listadoId, datos);
        registroId = guardada.registro.id;
        return guardada.espacio;
      },
      (espacio) => [
        "personas",
        datos.registroId ? "Persona cambiada" : "Persona agregada",
        `${datos.nombre} (${listadoDe(espacio, listadoId)})`,
      ],
    );
    return { registroId };
  },
  async importarPersonas(listadoId, datos) {
    await aplicar(
      (espacio) => operaciones.importarPersonas(espacio, listadoId, datos),
      (espacio) => [
        "personas",
        "Importación de WhatsApp",
        `${plural(datos.filas.length, "persona")} (${listadoDe(espacio, listadoId)})`,
      ],
    );
  },
  async registrarPago(registroId, datos) {
    await simularFallo();
    await aplicar(
      (espacio) => operaciones.registrarPago(espacio, registroId, datos),
      (espacio) => [
        "pagos",
        "Pago creado",
        [
          personaDe(espacio, registroId),
          datos.monto === null ? "Todo el saldo" : formatoCop(datos.monto),
          datos.metodo,
        ].join(" · "),
      ],
    );
  },
  async ajustarPago(pagoId, datos) {
    await aplicar(
      (espacio) => operaciones.ajustarPago(espacio, pagoId, datos),
      ["pagos", "Corrección de un pago creada", `${formatoCop(datos.monto)} · ${datos.motivo}`],
    );
  },
  async anular(que, id, motivo) {
    await aplicar(
      (espacio) => operaciones.anular(espacio, que, id, motivo),
      [...ANULADO[que], `Motivo: ${motivo}`],
    );
  },
  async registrarEntrega(datos) {
    await aplicar(
      (espacio) => operaciones.registrarEntrega(espacio, datos),
      [
        "entregas",
        datos.accion === "confirmar" ? "Recepción de dinero creada" : "Entrega creada",
        datos.monto === null ? "Todo lo disponible" : formatoCop(datos.monto),
      ],
    );
  },
  async registrarMovimiento(datos) {
    await aplicar(
      (espacio) => operaciones.registrarMovimiento(espacio, datos),
      ["movimientos", "Movimiento creado", `${datos.titulo} · ${formatoCop(datos.monto)}`],
    );
  },
  async guardarResponsable(datos) {
    await aplicar(
      (espacio) => operaciones.guardarResponsable(espacio, datos),
      [
        "ajustes",
        datos.id ? "Responsable cambiado" : "Responsable creado",
        `${datos.nombre} · ${datos.rol}`,
      ],
    );
  },
  async guardarCategoria(datos) {
    await aplicar(
      (espacio) => operaciones.guardarCategoria(espacio, datos),
      ["ajustes", datos.id ? "Categoría cambiada" : "Categoría creada", datos.nombre],
    );
  },
  async eliminarCategoria(id) {
    await aplicar(
      (espacio) => operaciones.eliminarCategoria(espacio, id),
      (espacio) => [
        "ajustes",
        "Categoría eliminada",
        espacio.categorias?.find((otra) => otra.id === id)?.nombre,
      ],
    );
  },
  async configurarNegocio(cambios) {
    await aplicar(
      (espacio) => operaciones.configurarNegocio(espacio, cambios),
      ["ajustes", "Negocio cambiado", cambios.nombre],
    );
  },
  async guardarMetodo(datos) {
    await aplicar(
      (espacio) => operaciones.guardarMetodo(espacio, datos),
      [
        "ajustes",
        datos.id ? "Método de pago cambiado" : "Método de pago creado",
        `${datos.nombre} · Activo: ${datos.activo ? "sí" : "no"}`,
      ],
    );
  },
  async activarResponsable(id) {
    await aplicar((espacio) => operaciones.activarResponsable(espacio, id));
  },
  async reiniciarDatos() {
    await aplicar(crearSemilla);
  },
  suscribir(alCambiar) {
    const escuchar = ({ key }: StorageEvent) => {
      if (key === CLAVE || key === null) alCambiar();
    };
    window.addEventListener("storage", escuchar);
    return () => window.removeEventListener("storage", escuchar);
  },
};
