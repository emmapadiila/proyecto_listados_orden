import type { FilaRegistro } from "@/types/api";
import type { ClaseListado, Pago } from "@/types/cobros";
import { formatoCop } from "./dinero";
import { fechaCorta } from "./fechas";
import { formatoPeso } from "./peso";

/** Marca la primera línea de un listado compartido: al importar el texto, esa línea se omite. */
export const MARCA_LISTADO = "📋";

const negrita = (texto: string) => `*${texto.replaceAll("*", "")}*`;

/** Una persona por línea, en el formato que también entiende la importación. */
function lineaPersona({ cliente, total, pagado, debe, pesoOz }: FilaRegistro) {
  const partes = [cliente, pesoOz ? formatoPeso(pesoOz) : "", formatoCop(total)];
  if (!debe) partes.push("✅");
  else if (pagado) partes.push(`abonó ${formatoCop(pagado)}`, `debe ${formatoCop(debe)}`);
  return partes.filter(Boolean).join(" — ").replace(" — ✅", " ✅");
}

/** Texto de un listado para WhatsApp. Quien aún no tiene compras no aparece. */
export function mensajeListado(nombre: string, filas: FilaRegistro[], soloDeudores: boolean) {
  const elegidas = filas.filter(({ total, debe }) => (soloDeudores ? debe > 0 : total > 0));
  const deuda = elegidas.reduce((suma, { debe }) => suma + debe, 0);
  return [
    `${MARCA_LISTADO} ${negrita(nombre)}${soloDeudores ? " · Pendientes de pago" : ""}`,
    "",
    ...elegidas.map((fila, indice) => `${indice + 1}. ${lineaPersona(fila)}`),
    "",
    `${MARCA_LISTADO} Por cobrar: ${negrita(formatoCop(deuda))}`,
  ].join("\n");
}

export interface CuentaPorCobrar {
  listado: string;
  clase: ClaseListado;
  total: number;
  pagado: number;
  debe: number;
  pagos: Pick<Pago, "fecha" | "monto">[];
}

/** Mensaje para una persona, con lo que debe en uno o varios listados. */
export function mensajeCobro({
  nombre,
  cuentas,
  negocio,
  nota,
}: {
  nombre: string;
  cuentas: CuentaPorCobrar[];
  negocio?: string;
  nota?: string;
}) {
  const saldo = cuentas.reduce((suma, { debe }) => suma + debe, 0);
  const bloques = cuentas.map(({ listado, clase, total, pagado, debe, pagos }) => {
    const abonos = pagos.map(
      ({ fecha, monto }) => `  • ${fechaCorta(fecha)}: ${formatoCop(monto)}`,
    );
    return [
      negrita(listado),
      `${clase === "prestamo" ? "Valor prestado" : "Valor total"}: ${formatoCop(total)}`,
      `Abonos: ${formatoCop(pagado)}`,
      ...(pagos.length > 1 ? abonos : []),
      ...(cuentas.length > 1 ? [`Saldo: ${formatoCop(debe)}`] : []),
    ].join("\n");
  });
  return [
    `Hola, ${nombre} 👋`,
    `Te compartimos el estado de tu cuenta${negocio ? ` con ${negocio}` : ""}:`,
    ...bloques,
    saldo
      ? `Saldo pendiente: ${negrita(formatoCop(saldo))}`
      : "Estás al día. ¡Gracias por tu pago!",
    ...(saldo && nota ? [nota] : []),
  ].join("\n\n");
}

/** WhatsApp corta los enlaces muy largos. */
const MAXIMO_ENLACE = 6_000;

/** Abre WhatsApp para elegir el contacto. `undefined` si el texto no cabe en un enlace. */
export function enlaceWhatsApp(texto: string) {
  const enlace = `https://wa.me/?text=${encodeURIComponent(texto)}`;
  return enlace.length <= MAXIMO_ENLACE ? enlace : undefined;
}
