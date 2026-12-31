import crearLibro from "write-excel-file/browser";
import { fechaHora, hoy } from "@/utils/fechas";
import { ESTADOS, type DatosExportacion } from "./datos";

const PESOS = '"$"#,##0';
const TITULO = { fontWeight: "bold", backgroundColor: "#86294F", textColor: "#FFFFFF" } as const;

/** Los importes van como números, para poder sumarlos en la hoja. */
export async function crearExcel({
  negocio,
  moneda,
  listado,
  filas,
}: DatosExportacion): Promise<Blob> {
  const pesos = (value: number) => ({ value, type: Number, format: PESOS }) as const;
  const encabezado = [
    "Persona",
    "Productos",
    "Peso (lb)",
    `Total (${moneda})`,
    `Pagado (${moneda})`,
    `Debe (${moneda})`,
    "Estado",
    "Métodos de pago",
  ].map((value) => ({ value, ...TITULO }));
  const { total, pagado, debe } = listado.resumen;
  const negrita = { fontWeight: "bold" } as const;
  return crearLibro(
    [
      [{ value: listado.nombre, fontWeight: "bold", fontSize: 14 }],
      [{ value: `${negocio} · ${fechaHora(hoy())}` }],
      encabezado,
      ...filas.map((fila) => [
        { value: fila.cliente },
        { value: fila.conceptos },
        fila.pesoOz ? { value: fila.pesoOz / 16, type: Number, format: "0.00" } : null,
        pesos(fila.total),
        pesos(fila.pagado),
        pesos(fila.debe),
        { value: ESTADOS[fila.estadoPago] },
        { value: fila.metodos.join(", ") },
      ]),
      [
        { value: "Total", ...negrita },
        null,
        null,
        { ...pesos(total), ...negrita },
        { ...pesos(pagado), ...negrita },
        { ...pesos(debe), ...negrita },
      ],
    ],
    {
      sheet: "Listado",
      stickyRowsCount: 3,
      columns: [28, 32, 10, 15, 15, 15, 15, 24].map((width) => ({ width })),
    },
  ).toBlob();
}
