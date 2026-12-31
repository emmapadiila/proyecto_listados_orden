import type { DatosEntrega as EntregaValidada } from "@/modules/entregas/validations/esquemas";
import type { FiltroAuditoria as TodosAuditoria } from "@/modules/auditoria/validations/esquemas";
import type { FiltroClientes as TodosClientes } from "@/modules/clientes/validations/esquemas";
import type {
  CambioEspacio,
  DatosMetodo as MetodoValidado,
  NuevoEspacio,
} from "@/modules/espacios/validations/esquemas";
import type {
  CambioListado,
  DatosDuplicado,
  DatosImportacion,
  DatosPersona as PersonaValidada,
  FiltroListados as TodosListados,
  FiltroRegistros as TodosRegistros,
  NuevoListado,
} from "@/modules/listados/validations/esquemas";
import type {
  DatosMovimiento,
  FiltroMovimientos as TodosMovimientos,
} from "@/modules/movimientos/validations/esquemas";
import type {
  DatosAjuste,
  DatosPago,
  FiltroPagos as TodosPagos,
} from "@/modules/pagos/validations/esquemas";
import type { NuevoResponsable } from "@/modules/responsables/validations/esquemas";
import type { Credenciales } from "@/modules/sesion/validations/esquemas";
import type {
  Categoria,
  ClaseListado,
  Espacio,
  Listado,
  Metodo,
  MetodoPago,
  Movimiento,
  Pago,
  Preferencias,
  Responsable,
  Rol,
  TipoMovimiento,
} from "./cobros";

export interface Pagina<T> {
  filas: T[];
  /** Filas que cumplen el filtro, contando todas las páginas. */
  total: number;
  pagina: number;
  porPagina: number;
}

export interface Paginacion {
  /** Empieza en 1. */
  pagina?: number;
  /** 50 por defecto, 200 como máximo. */
  porPagina?: number;
}

/** Los filtros que usa una pantalla, de los que admite el esquema de la API. Todos son opcionales. */
type Elegir<Filtro, Campos extends keyof Filtro> = Partial<Pick<Filtro, Campos>>;

/** Lo que se envía al guardar sale de los esquemas de validación: no se declara dos veces. */
export type {
  CambioListado,
  Credenciales,
  DatosAjuste,
  DatosImportacion,
  DatosMovimiento,
  DatosPago,
  NuevoListado,
};

/** Lo que se lee al abrir la aplicación. No incluye personas ni pagos. */
export interface Negocio extends Preferencias {
  id: string;
  nombre: string;
  responsables: Responsable[];
  /** Quien usa la aplicación. */
  responsableActivoId: string;
  categorias: Categoria[];
  metodos: Metodo[];
}

export interface Totales {
  personas: number;
  total: number;
  pagado: number;
  debe: number;
  confirmado: number;
  porConfirmar: number;
  sinEntregar: number;
}

export interface ResumenClase extends Totales {
  /** Sin contar los archivados. Los importes sí los incluyen. */
  listados: number;
  archivados: number;
}

export interface ResumenNegocio extends Record<ClaseListado, ResumenClase> {
  /** Personas con saldo pendiente. */
  deudores: number;
  pagos: number;
}

export interface ListadoConResumen extends Listado {
  resumen: Totales;
}

export type FiltroListados = Elegir<
  TodosListados,
  "q" | "clase" | "estado" | "categoriaId" | "pagina" | "porPagina"
>;

/** `sin_compras`: está en el listado, pero aún no tiene productos. */
export type EstadoPago = "sin_compras" | "pendiente" | "parcial" | "pagado";
/** `deben` reúne pendientes y parciales. */
export type FiltroEstado = NonNullable<TodosRegistros["estado"]>;

/** Una persona dentro de un listado, con sus totales. */
export interface FilaRegistro {
  registroId: string;
  listadoId: string;
  clienteId: string;
  cliente: string;
  total: number;
  pagado: number;
  debe: number;
  estadoPago: EstadoPago;
  fechaDevolucion: string | null;
  vencido: boolean;
  /** Cuántos productos tiene. */
  productos: number;
  pesoOz: number;
  conceptos: string;
  confirmado: number;
  porConfirmar: number;
  sinEntregar: number;
  /** Métodos con los que ha pagado. */
  metodos: string[];
}

export type FiltroRegistros = Partial<TodosRegistros>;

/** Productos, pagos, cambios y entregas de unos pocos registros. */
export interface Detalle extends Pick<
  Espacio,
  "listados" | "personas" | "registros" | "entregas" | "confirmaciones"
> {
  /** Registros de la persona, contando todas las páginas. */
  total: number;
  /** Presente al consultar por persona. */
  cliente?: FilaCliente;
}

export type ConsultaDetalle = { registroId: string } | ({ clienteId: string } & Paginacion);

export interface FilaPago {
  pagoId: string;
  registroId: string;
  listadoId: string;
  listado: string;
  clienteId: string;
  cliente: string;
  tipo: Pago["tipo"];
  /** Con sus correcciones. */
  montoNeto: number;
  metodo: MetodoPago;
  fecha: string;
  receptorId: string;
  receptor: string;
  confirmado: number;
  porConfirmar: number;
  sinEntregar: number;
}

export type FiltroPagos = Elegir<
  TodosPagos,
  "q" | "tipo" | "metodoId" | "receptorId" | "pagina" | "porPagina"
>;

export interface PaginaPagos extends Pagina<FilaPago> {
  /** Suma de todas las páginas. */
  monto: number;
}

export interface FilaCliente {
  clienteId: string;
  nombre: string;
  /** En cuántos listados está. */
  registros: number;
  total: number;
  pagado: number;
  debe: number;
}

export type FiltroClientes = Partial<TodosClientes>;

export interface PaginaClientes extends Pagina<FilaCliente> {
  /** Suma de todas las páginas. */
  debe: number;
}

/** Lo que ha recibido un responsable y no ha llegado al administrador. */
export interface CuentaCobrador {
  responsableId: string;
  recibido: number;
  sinEntregar: number;
  porConfirmar: number;
}

/** Dinero de un cobrador que quien consulta puede entregar o confirmar. */
export interface DineroCobrador {
  cobradorId: string;
  sinEntregar: number;
  porConfirmar: number;
  personasSinEntregar: number;
  personas: number;
}

/** Una entrega o una confirmación. */
export interface Traslado {
  id: string;
  confirmada: boolean;
  fecha: string;
  autorId: string;
  /** Negativo solo en una corrección. */
  monto: number;
  pagos: number;
  /** Entrega de la que aún no se ha confirmado nada. */
  anulable: boolean;
}

/** `q`: parte del concepto, el nombre o el listado, o el monto exacto. */
export type FiltroMovimientos = Elegir<
  TodosMovimientos,
  "q" | "tipo" | "orden" | "pagina" | "porPagina"
>;

export interface DiaCaja extends Record<TipoMovimiento, number> {
  /** AAAA-MM-DD, en hora de Colombia. */
  dia: string;
  operaciones: number;
}

export interface Caja {
  /** Desde el principio. */
  ingresos: number;
  gastos: number;
  /** Solo los días pedidos que tuvieron movimientos. */
  dias: DiaCaja[];
}

export interface EntradaAuditoria {
  id: string;
  fecha: string;
  /** Vacío si el cambio no lo hizo una persona del negocio. */
  autor?: string;
  titulo: string;
  detalle: string;
}

export const SECCIONES_AUDITORIA = {
  pagos: "Pagos",
  entregas: "Entregas",
  personas: "Personas",
  listados: "Listados",
  movimientos: "Movimientos",
  ajustes: "Configuración",
} as const;
export type SeccionAuditoria = keyof typeof SECCIONES_AUDITORIA;

export type FiltroAuditoria = Elegir<
  TodosAuditoria,
  "seccion" | "responsableId" | "pagina" | "porPagina"
>;

/** Solo cambia lo que se incluye. `null` quita el valor. */
export type CambioNegocio = CambioEspacio;

/** Con `id` se cambia uno existente. */
export type DatosMetodo = MetodoValidado & { id?: string };

export interface DatosPersona extends Omit<PersonaValidada, "fechaDevolucion"> {
  /** Con valor se reemplaza ese registro. Sin él, los productos se añaden a la persona. */
  registroId?: string;
  /** Solo préstamos. `null` quita la fecha; sin valor se conserva la anterior. */
  fechaDevolucion?: string | null;
}

/**
 * - `pago`: la persona pagó más o menos de lo anotado.
 * - `sin_entregar`: parte de lo que el cobrador aún debía entregar nunca existió.
 * - `recepcion`: se confirmó dinero que no llegó; vuelve a quedar en manos del cobrador.
 */
export type TipoAjuste = DatosAjuste["tipo"];

export type Anulable = "pago" | "entrega" | "movimiento";

export type AccionEntrega = "entregar" | "confirmar";

/** Sin `registroIds` se usa todo el dinero de `cobradorId`, que entonces es obligatorio. */
export type DatosEntrega = EntregaValidada & { accion: AccionEntrega };

export type FilaImportada = DatosImportacion["filas"][number];

export type EstadoFila = "Nueva" | "Modificada" | "Sin cambios" | "Revisar" | "Posible duplicado";

export interface FilaRevisada extends FilaImportada {
  indice: number;
  original: string;
  estado: EstadoFila;
  nota?: string;
}

export interface RevisionImportacion {
  filas: FilaRevisada[];
  /** Personas del listado que no están en el texto. */
  ausentes: string[];
}

export interface DatosResponsable extends NuevoResponsable {
  /** Con `id` se cambia uno existente. */
  id?: string;
  activo?: boolean;
}

/**
 * Contrato entre la interfaz y el backend.
 *
 * Los métodos rechazan con un `ErrorCifra` cuyo mensaje se muestra tal cual a la persona.
 * El servidor debe repetir todas las validaciones: las de la interfaz solo son una ayuda.
 */
/** Las listas admiten una señal para abandonar una lectura que ya no interesa. */
export interface CifraApi {
  obtenerNegocio(): Promise<Negocio>;
  obtenerResumen(): Promise<ResumenNegocio>;
  /** Del más reciente al más antiguo. */
  listarListados(filtro: FiltroListados, senal?: AbortSignal): Promise<Pagina<ListadoConResumen>>;
  obtenerListado(id: string): Promise<ListadoConResumen>;
  /** Por nombre. */
  listarRegistros(
    listadoId: string,
    filtro: FiltroRegistros,
    senal?: AbortSignal,
  ): Promise<Pagina<FilaRegistro>>;
  obtenerDetalle(consulta: ConsultaDetalle): Promise<Detalle>;
  listarPagos(filtro: FiltroPagos, senal?: AbortSignal): Promise<PaginaPagos>;
  listarClientes(filtro: FiltroClientes, senal?: AbortSignal): Promise<PaginaClientes>;
  listarCobradores(): Promise<CuentaCobrador[]>;
  listarTraslados(filtro: Paginacion): Promise<Pagina<Traslado>>;
  /** Sin `registroIds`, todo el dinero de `cobradorId`. */
  consultarDinero(consulta: {
    registroIds?: string[];
    cobradorId?: string;
  }): Promise<DineroCobrador[]>;
  listarMovimientos(filtro: FiltroMovimientos, senal?: AbortSignal): Promise<Pagina<Movimiento>>;
  /** `desde`: primer día que se detalla (AAAA-MM-DD). */
  obtenerCaja(desde: string): Promise<Caja>;
  /** Interpreta un texto pegado y lo compara con el listado. No guarda nada. */
  revisarImportacion(listadoId: string, texto: string): Promise<RevisionImportacion>;
  /** Solo administradores. */
  listarAuditoria(filtro: FiltroAuditoria, senal?: AbortSignal): Promise<Pagina<EntradaAuditoria>>;

  crearListado(datos: NuevoListado): Promise<{ id: string }>;
  editarListado(id: string, datos: CambioListado): Promise<void>;
  /** Copia la configuración y, si se pide, las personas. Nunca compras, pagos ni deudas. */
  duplicarListado(id: string, datos: DatosDuplicado): Promise<{ id: string }>;
  /** Archivar deja el listado en solo lectura. Solo administradores. */
  archivarListado(id: string, archivar: boolean): Promise<void>;
  guardarPersona(listadoId: string, datos: DatosPersona): Promise<{ registroId: string }>;
  importarPersonas(listadoId: string, datos: DatosImportacion): Promise<void>;
  registrarPago(registroId: string, datos: DatosPago): Promise<void>;
  /** Corrige un pago ya confirmado sin modificarlo. Solo administradores. */
  ajustarPago(pagoId: string, datos: DatosAjuste): Promise<void>;
  /** Solo administradores, y solo lo que aún no se ha confirmado. */
  anular(que: Anulable, id: string, motivo: string): Promise<void>;
  registrarEntrega(datos: DatosEntrega): Promise<void>;
  registrarMovimiento(datos: DatosMovimiento): Promise<void>;
  guardarResponsable(datos: DatosResponsable): Promise<void>;
  /** Sin `id` crea la categoría. */
  guardarCategoria(datos: { id?: string; nombre: string }): Promise<void>;
  /** Solo administradores. Sus listados quedan sin categoría. */
  eliminarCategoria(id: string): Promise<void>;
  /** Solo administradores. */
  configurarNegocio(cambios: CambioNegocio): Promise<void>;
  /** Solo administradores. Sin `id` crea el método. */
  guardarMetodo(datos: DatosMetodo): Promise<void>;
  /** Solo existe con datos simulados: con cuentas reales, el responsable sale de la sesión. */
  activarResponsable?(id: string): Promise<void>;
  /** Solo existe con datos simulados. */
  reiniciarDatos?(): Promise<void>;
  /** Solo con datos simulados: avisa de cambios hechos en otra pestaña. Devuelve cómo dejar de escuchar. */
  suscribir?(alCambiar: () => void): () => void;
}

export interface NegocioDisponible {
  id: string;
  nombre: string;
  rol: Rol;
}

export interface Sesion {
  correo: string;
  /** Negocios a los que pertenece la persona. Vacío si aún no tiene ninguno. */
  negocios: NegocioDisponible[];
  negocioId?: string;
}

/** Cuentas y sesión. Mismas reglas de error que `CifraApi`. */
export interface SesionApi {
  /** Rechaza con el código `sin_sesion` si nadie ha entrado. */
  obtener(): Promise<Sesion>;
  iniciar(datos: Credenciales): Promise<void>;
  /** Devuelve el mensaje que se muestra a la persona. */
  registrar(datos: Credenciales): Promise<string>;
  recuperar(correo: string): Promise<string>;
  /** Necesita una sesión: la normal o la que abre el enlace de recuperación. */
  cambiarClave(clave: string): Promise<void>;
  cerrar(): Promise<void>;
  crearNegocio(datos: NuevoEspacio): Promise<void>;
  elegirNegocio(id: string): void;
}
