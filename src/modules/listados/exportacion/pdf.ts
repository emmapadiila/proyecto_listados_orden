import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatoCop } from "@/utils/dinero";
import { fechaHora, hoy } from "@/utils/fechas";
import { celdas, COLUMNAS, type DatosExportacion } from "./datos";

const CIRUELA: [number, number, number] = [70, 32, 56];
const VINO: [number, number, number] = [134, 41, 79];
const ROSA: [number, number, number] = [252, 232, 240];

/** Las fuentes del PDF solo tienen los caracteres de Europa occidental: no hay emojis. */
export const paraPdf = (texto: string) =>
  texto
    .replaceAll("−", "-")
    .replaceAll("\u00a0", " ")
    .replace(/[^\x20-\x7e¡-ÿ–—•…€‘’“”]/gu, "")
    .trim();

export function crearPdf({ negocio, moneda, listado, filas }: DatosExportacion): Blob {
  const pdf = new jsPDF({ unit: "mm", format: "letter" });
  const ancho = pdf.internal.pageSize.getWidth();
  const alto = pdf.internal.pageSize.getHeight();
  const { total, pagado, debe, personas } = listado.resumen;

  pdf
    .setTextColor(...CIRUELA)
    .setFont("helvetica", "bold")
    .setFontSize(18);
  const titulo = pdf.splitTextToSize(paraPdf(listado.nombre), ancho - 28) as string[];
  pdf.text(titulo, 14, 18);
  const bajoTitulo = 18 + titulo.length * 7;
  pdf.setFont("helvetica", "normal").setFontSize(10);
  pdf.text(paraPdf(`${negocio} · ${fechaHora(hoy())} · Valores en ${moneda}`), 14, bajoTitulo);
  pdf.setTextColor(...VINO).setFont("helvetica", "bold");
  pdf.text(
    paraPdf(
      `${personas} personas · Total ${formatoCop(total)} · Pagado ${formatoCop(pagado)} · Por cobrar ${formatoCop(debe)}`,
    ),
    14,
    bajoTitulo + 6,
  );

  const derecha = { halign: "right" } as const;
  autoTable(pdf, {
    startY: bajoTitulo + 11,
    margin: { left: 14, right: 14, bottom: 16 },
    head: [[...COLUMNAS]],
    body: filas.map((fila) => celdas(fila).map(paraPdf)),
    foot: [
      ["Total", "", "", total, pagado, debe].map((v) =>
        typeof v === "number" ? paraPdf(formatoCop(v)) : v,
      ),
    ],
    showFoot: "lastPage",
    styles: { font: "helvetica", fontSize: 9, cellPadding: 2, textColor: [52, 36, 46] },
    headStyles: { fillColor: VINO, textColor: 255 },
    footStyles: { fillColor: ROSA, textColor: CIRUELA },
    alternateRowStyles: { fillColor: [255, 250, 245] },
    columnStyles: { 3: derecha, 4: derecha, 5: derecha },
    didParseCell({ section, column, cell }) {
      if (section !== "body" && column.index >= 3 && column.index <= 5)
        cell.styles.halign = "right";
    },
  });

  const paginas = pdf.getNumberOfPages();
  pdf.setFont("helvetica", "normal").setFontSize(8).setTextColor(109, 80, 93);
  for (let pagina = 1; pagina <= paginas; pagina++) {
    pdf.setPage(pagina);
    pdf.text(`Cifra · Página ${pagina} de ${paginas}`, ancho / 2, alto - 8, { align: "center" });
  }
  return pdf.output("blob");
}
