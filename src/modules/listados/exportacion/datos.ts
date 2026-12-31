import type { FilaRegistro, ListadoConResumen } from "@/types/api";
import { formatoCop } from "@/utils/dinero";
import { formatoPeso } from "@/utils/peso";

export interface DatosExportacion {
  negocio: string;
  moneda: string;
  listado: ListadoConResumen;
  filas: FilaRegistro[];
}

export const ESTADOS: Record<FilaRegistro["estadoPago"], string> = {
  sin_compras: "Sin compras",
  pendiente: "Pendiente",
  parcial: "Abono parcial",
  pagado: "Pagado",
};

export const COLUMNAS = [
  "Persona",
  "Productos",
  "Peso",
  "Total",
  "Pagado",
  "Debe",
  "Estado",
] as const;

export const celdas = (fila: FilaRegistro) => [
  fila.cliente,
  fila.conceptos,
  fila.pesoOz ? formatoPeso(fila.pesoOz) : "",
  formatoCop(fila.total),
  formatoCop(fila.pagado),
  formatoCop(fila.debe),
  ESTADOS[fila.estadoPago],
];

/** Nombre de archivo que admite cualquier sistema. */
export const nombreArchivo = (listado: string, extension: string) =>
  `${
    listado
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/[^\w-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "listado"
  }.${extension}`;
