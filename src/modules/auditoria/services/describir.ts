import { formatoCop } from "@/utils/dinero";
import { fechaDia } from "@/utils/fechas";
import { formatoPeso } from "@/utils/peso";

export interface CambioAuditado {
  tabla: string;
  accion: string;
  antes: Record<string, unknown> | null;
  despues: Record<string, unknown> | null;
}

/** [nombre, terminación de «cread_», «cambiad_»…] */
const TABLAS: Record<string, [string, "o" | "a"]> = {
  espacios: ["Negocio", "o"],
  responsables: ["Responsable", "o"],
  categorias: ["Categoría", "a"],
  metodos_pago: ["Método de pago", "o"],
  listados: ["Listado", "o"],
  clientes: ["Persona", "a"],
  registros: ["Persona del listado", "a"],
  productos: ["Producto", "o"],
  pagos: ["Pago", "o"],
  ajustes: ["Corrección de un pago", "a"],
  entregas: ["Entrega", "a"],
  confirmaciones: ["Recepción de dinero", "a"],
  movimientos: ["Movimiento", "o"],
};

const pesos = (valor: unknown) => formatoCop(Number(valor));
/** Solo lo que dice algo a una persona: el resto de columnas son identificadores y fechas internas. */
const CAMPOS: Record<string, [string, ((valor: unknown) => string)?]> = {
  nombre: ["Nombre"],
  titulo: ["Concepto"],
  concepto: ["Concepto"],
  monto: ["Valor", pesos],
  peso_oz: ["Peso", (valor) => formatoPeso(Number(valor))],
  cantidad: ["Cantidad"],
  precio: ["Precio", pesos],
  unidad: ["Precio por"],
  rol: ["Rol"],
  correo: ["Correo"],
  activo: ["Activo", (valor) => (valor ? "sí" : "no")],
  moneda: ["Moneda"],
  precio_libra: ["Precio por libra", pesos],
  nota_cobro: ["Nota de cobro"],
  fecha_devolucion: ["Fecha de devolución", (valor) => fechaDia(String(valor))],
  motivo: ["Motivo"],
  motivo_anulacion: ["Motivo"],
};
/** Bastan para reconocer algo recién creado o eliminado. */
const PRINCIPALES = ["nombre", "titulo", "concepto", "monto", "motivo"];

const leer = (campo: string, valor: unknown) =>
  valor === null || valor === undefined || valor === ""
    ? "sin valor"
    : (CAMPOS[campo]?.[1]?.(valor) ?? String(valor));

function verbo({ accion, antes, despues }: CambioAuditado) {
  if (accion === "INSERT") return "cread";
  if (accion === "DELETE") return "eliminad";
  const aparece = (campo: string) => !antes?.[campo] && despues?.[campo];
  if (aparece("anulado_en")) return "anulad";
  if (aparece("archivado_en")) return "archivad";
  if (antes?.archivado_en && !despues?.archivado_en) return "restaurad";
  return "cambiad";
}

/** Explica un cambio de la base de datos con palabras de la aplicación. */
export function describirAuditoria(cambio: CambioAuditado): { titulo: string; detalle: string } {
  const { tabla, accion, antes, despues } = cambio;
  const [nombre, genero] = TABLAS[tabla] ?? [tabla, "o"];
  const titulo = `${nombre} ${verbo(cambio)}${genero}`;
  const fila = despues ?? antes ?? {};
  if (accion !== "UPDATE") {
    const datos = PRINCIPALES.filter((campo) => fila[campo]).map((campo) =>
      leer(campo, fila[campo]),
    );
    return { titulo, detalle: datos.join(" · ") };
  }
  const cambios = Object.keys(CAMPOS)
    .filter((campo) => campo in fila && antes?.[campo] !== despues?.[campo])
    .map((campo) => {
      const previo = antes?.[campo] === null ? "" : `${leer(campo, antes?.[campo])} → `;
      return `${CAMPOS[campo]?.[0]}: ${previo}${leer(campo, despues?.[campo])}`;
    });
  const quien = [fila.nombre, fila.titulo, fila.concepto].find(Boolean);
  const cual = cambios.some((texto) => /^(Nombre|Concepto):/.test(texto)) ? undefined : quien;
  return { titulo, detalle: [cual, ...cambios].filter(Boolean).join(" · ") };
}
