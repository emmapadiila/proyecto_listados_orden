/** Tipos del dominio. Los importes son enteros en la moneda del negocio y las fechas, texto ISO 8601. */

export type ClaseListado = "venta" | "prestamo";
export type UnidadPrecio = "libra" | "unidad";
export type Rol = "Administrador" | "Cobrador";

export const METODOS_PAGO = ["Efectivo", "Nequi", "Daviplata", "Transferencia", "Otro"] as const;
/** Nombre del método. Cada negocio puede añadir los suyos a los de `METODOS_PAGO`. */
export type MetodoPago = string;

/** Todas se escriben con «$» y sin centavos. Cambiar de moneda no convierte ningún importe. */
export const MONEDAS = {
  COP: "Peso colombiano",
  ARS: "Peso argentino",
  CLP: "Peso chileno",
  DOP: "Peso dominicano",
  MXN: "Peso mexicano",
  USD: "Dólar estadounidense",
} as const;
export type Moneda = keyof typeof MONEDAS;

export interface Categoria {
  id: string;
  nombre: string;
}

export interface Metodo {
  id: string;
  nombre: string;
  /** `false` si no se ofrece al registrar pagos. Los pagos anteriores lo conservan. */
  activo: boolean;
  /** `false` en los comunes a todos los negocios: se pueden ocultar, pero no renombrar. */
  propio: boolean;
}

export interface Preferencias {
  moneda: Moneda;
  /** Precio por libra que se propone al crear un listado. */
  precioLibra?: number;
  /** Método que aparece elegido al registrar un pago. */
  metodoPredeterminadoId?: string;
  /** Texto al final de los mensajes de cobro. */
  notaCobro?: string;
}

export interface Responsable {
  id: string;
  nombre: string;
  rol: Rol;
  /** `false` si ya no cobra: conserva su historial, pero no recibe pagos nuevos. */
  activo?: boolean;
  /** Con él entra al negocio al crear su cuenta. */
  correo?: string;
  tieneCuenta?: boolean;
}

export interface Listado {
  id: string;
  nombre: string;
  clase: ClaseListado;
  /** Precio por `unidad`. Solo en listados de venta. */
  precio?: number;
  unidad: UnidadPrecio;
  creadoEn: string;
  creadoPor: string;
  categoriaId?: string;
  /** Con valor, el listado es de solo lectura. */
  archivadoEn?: string;
}

export interface Persona {
  id: string;
  nombre: string;
}

/** Compra o préstamo dentro del registro de una persona. */
export interface Producto {
  id: string;
  concepto: string;
  monto: number;
  /** Peso total en onzas (16 oz = 1 lb). */
  pesoOz?: number;
  cantidad?: number;
  fecha: string;
  registradoPor: string;
}

export interface Pago {
  id: string;
  tipo: "completo" | "abono";
  monto: number;
  metodo: MetodoPago;
  /** Cuándo se pagó. */
  fecha: string;
  /** Cuándo se anotó: puede ser posterior a `fecha`. */
  registradoEn: string;
  registradoPor: string;
  /** Quién recibió el dinero. */
  receptorId: string;
  /** Rol del receptor en el momento del pago: decide si falta entregar el dinero. */
  rolReceptor: Rol;
}

export interface Cambio {
  id: string;
  fecha: string;
  autorId: string;
  texto: string;
}

/** Una persona dentro de un listado. */
export interface Registro {
  id: string;
  listadoId: string;
  personaId: string;
  productos: Producto[];
  pagos: Pago[];
  cambios: Cambio[];
  /** Día acordado para devolver un préstamo (AAAA-MM-DD). */
  fechaDevolucion?: string;
}

/** Parte de un pago incluida en una entrega o en una confirmación. */
export interface PartidaDinero {
  registroId: string;
  pagoId: string;
  monto: number;
}

/** Un cobrador informa que entregó el dinero. */
export interface Entrega {
  id: string;
  fecha: string;
  autorId: string;
  partidas: PartidaDinero[];
}

/** Un administrador confirma que recibió el dinero. */
export interface Confirmacion {
  id: string;
  /** Vacío si se confirmó sin una entrega reportada. */
  entregaId?: string;
  fecha: string;
  autorId: string;
  partidas: PartidaDinero[];
}

export type TipoMovimiento = "venta" | "gasto" | "abono";

export interface Movimiento {
  id: string;
  tipo: TipoMovimiento;
  titulo: string;
  monto: number;
  fecha: string;
  /** Presentes si el movimiento viene de un pago registrado en un listado. */
  listadoId?: string;
  registroId?: string;
}

/**
 * Personas de uno o varios listados con todo su detalle. La demostración guarda así el negocio
 * completo; las pantallas solo reciben el fragmento que muestran.
 */
export interface Espacio {
  listados: Listado[];
  personas: Persona[];
  registros: Registro[];
  responsables: Responsable[];
  responsableActivoId: string;
  entregas: Entrega[];
  confirmaciones: Confirmacion[];
  /** Gastos e ingresos ajenos a los listados. */
  movimientos: Movimiento[];
}
