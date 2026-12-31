/**
 * Qué devuelve cada endpoint, deducido del servicio que lo atiende. Si un servicio cambia su
 * respuesta, las pruebas que usan el campo cambiado dejan de compilar.
 */
import type { listarAuditoria } from "@/modules/auditoria/services/auditoria";
import type { buscarClientes, obtenerCliente } from "@/modules/clientes/services/clientes";
import type {
  confirmarRecepcion,
  consultarDinero,
  obtenerEntrega,
} from "@/modules/entregas/services/entregas";
import type { obtenerDetalle, obtenerNegocio } from "@/modules/espacios/services/espacios";
import type {
  listarListados,
  listarPersonas,
  obtenerListado,
} from "@/modules/listados/services/listados";
import type { obtenerRegistro, revisarTexto } from "@/modules/listados/services/registros";
import type { listarMovimientos } from "@/modules/movimientos/services/movimientos";
import type { listarPagos, obtenerPago } from "@/modules/pagos/services/pagos";
import type { listarPrestamos } from "@/modules/prestamos/services/prestamos";
import type { listarResponsables } from "@/modules/responsables/services/responsables";
import type { obtenerSesion } from "@/modules/sesion/services/sesion";

// Los parámetros no importan aquí, solo lo que devuelve.
type De<F extends (...datos: never[]) => unknown> = Awaited<ReturnType<F>>;

/** De la ruta más concreta a la más general: gana la primera que coincide. */
type Tabla = [
  [`${string} /api/auth/sesion`, De<typeof obtenerSesion>],
  [`${string} /api/espacio`, De<typeof obtenerNegocio>],
  ["GET /api/responsables", De<typeof listarResponsables>],
  ["GET /api/listados", De<typeof listarListados>],
  ["POST /api/listados", De<typeof obtenerListado>],
  [`GET /api/listados/${string}/registros`, De<typeof listarPersonas>],
  [`POST /api/listados/${string}/registros`, De<typeof obtenerRegistro>],
  [`POST /api/listados/${string}/importaciones/revision`, De<typeof revisarTexto>],
  [`${string} /api/listados/${string}`, De<typeof obtenerListado>],
  [`POST /api/registros/${string}/pagos`, De<typeof obtenerPago>],
  [`${string} /api/registros/${string}`, De<typeof obtenerRegistro>],
  ["GET /api/pagos", De<typeof listarPagos>],
  [`${string} /api/pagos/${string}`, De<typeof obtenerPago>],
  ["POST /api/entregas" | `GET /api/entregas/${string}`, De<typeof obtenerEntrega>],
  ["POST /api/confirmaciones", De<typeof confirmarRecepcion>],
  ["POST /api/dinero", De<typeof consultarDinero>],
  ["GET /api/prestamos", De<typeof listarPrestamos>],
  ["GET /api/clientes", De<typeof buscarClientes>],
  [`GET /api/clientes/${string}`, De<typeof obtenerCliente>],
  ["GET /api/detalle", De<typeof obtenerDetalle>],
  ["GET /api/movimientos", De<typeof listarMovimientos>],
  ["GET /api/auditoria", De<typeof listarAuditoria>],
];

type Buscar<Filas, Clave> = Filas extends [[infer Patron, infer Datos], ...infer Resto]
  ? Clave extends Patron
    ? Datos
    : Buscar<Resto, Clave>
  : { id: string };

export type DatosDe<
  Metodo extends string,
  Ruta extends string,
> = Ruta extends `${infer SinFiltros}?${string}`
  ? Buscar<Tabla, `${Metodo} ${SinFiltros}`>
  : Buscar<Tabla, `${Metodo} ${Ruta}`>;
