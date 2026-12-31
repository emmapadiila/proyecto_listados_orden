import type { EstadoFila, FilaRevisada, RevisionImportacion } from "@/types/api";
import { METODOS_PAGO, type Listado, type MetodoPago } from "@/types/cobros";
import { leerCop, montoValido } from "@/utils/dinero";
import { MARCA_LISTADO } from "@/utils/mensajes";
import { leerCantidad, leerPeso, precioPorPeso } from "@/utils/peso";
import { normalizar } from "@/utils/texto";

const IMPORTE = "\\$?\\s*\\d+(?:[., ]\\d+)*";
const MEDIDA = "(?:\\d+(?:[.,]\\d{1,3})?\\s*[¼½¾]?|[¼½¾])";
const LIBRAS = new RegExp(
  `(${MEDIDA})\\s*(?:libras?|lbs?)\\b(?:\\s*(?:y\\s+)?(${MEDIDA})\\s*(?:onzas?|oz)\\b)?`,
  "i",
);
const ONZAS = new RegExp(`(${MEDIDA})\\s*(?:onzas?|oz)\\b`, "i");
const UNIDADES = /(\d+(?:[,.]\d{1,3})?)\s*(?:unidades?|unds?|uds?)\b/i;
const FIN_NOMBRE =
  /[\d$¼½¾✅✔☑]|(?:^|\s)(?:pago|pagado|abono|debe|pendiente|prestado|peso|valor|total|nequi|daviplata|efectivo|transferencia)\b/i;

interface LineaLeida {
  original: string;
  nombre: string;
  total?: number;
  pesoOz?: number;
  cantidad?: number;
  pagado?: number;
  completo: boolean;
  metodo?: MetodoPago;
  problema?: string;
}

const literal = (texto: string) => texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const sinTildes = (texto: string) => texto.normalize("NFD").replace(/\p{Diacritic}/gu, "");

function leerLinea(original: string, metodos: readonly string[]): LineaLeida {
  const linea = original
    .trim()
    .replace(/^(?:[\s•*\-–—✅✔☑]|\uFE0F)+/, "")
    .replace(/^\d+[.)]\s*/, "")
    .replace(/[*_~]/g, "")
    .normalize("NFC");
  const comparable = sinTildes(linea);
  const corte = comparable.search(FIN_NOMBRE);
  const nombre = (corte < 0 ? linea : linea.slice(0, corte)).replace(/[;:|,.\s–—-]+$/, "").trim();
  let datos = corte < 0 ? "" : comparable.slice(corte);

  const extraer = (patron: RegExp) => {
    const hallado = patron.exec(datos);
    if (hallado) datos = datos.replace(hallado[0], " ");
    return hallado;
  };

  const metodo = metodos.find((opcion) =>
    new RegExp(`(?<![\\p{L}\\d])${literal(sinTildes(opcion))}(?![\\p{L}\\d])`, "iu").test(datos),
  );
  const completo =
    /[✅✔☑]/.test(original) || /\b(?:pagado|pago\s+completo|pago\s+todo)\b/i.test(datos);
  const abono = extraer(
    new RegExp(`\\b(?:abono|pago(?:\\s+parcial)?)\\s*[:=–—-]?\\s*(${IMPORTE})`, "i"),
  );
  const deuda = extraer(new RegExp(`\\b(?:debe|saldo|pendiente)\\s*[:=–—-]?\\s*(${IMPORTE})`, "i"));
  const libras = extraer(LIBRAS);
  const onzas = libras ? null : extraer(ONZAS);
  const unidades = extraer(UNIDADES);
  const importe = new RegExp(IMPORTE).exec(datos);

  const pagado = abono?.[1] ? leerCop(abono[1]) : undefined;
  const saldo = deuda?.[1] ? leerCop(deuda[1]) : undefined;
  const pesoOz = leerPeso(libras?.[1] ?? "", libras?.[2] ?? onzas?.[1] ?? "");
  const cantidad = unidades?.[1] ? leerCantidad(unidades[1]) : undefined;
  let total = importe ? leerCop(importe[0]) : undefined;
  if (total === undefined && pagado && saldo) total = pagado + saldo;
  if (total === undefined && completo) total = pagado;

  let problema: string | undefined;
  if (!/\p{L}/u.test(nombre)) problema = "No se reconoció el nombre.";
  else if ((importe && !total) || (abono && !pagado) || (deuda && !saldo))
    problema = "Revisa el formato del valor.";
  else if (pesoOz === null) problema = "Revisa el peso.";
  else if (completo && saldo) problema = "Está marcada como pagada, pero indica saldo pendiente.";
  else if (importe && total && pagado && saldo && total !== pagado + saldo)
    problema = "El abono y el saldo no coinciden con el total.";
  else if (/\b(?:kilos?|kg)\b/i.test(datos)) problema = "Convierte el peso a libras.";

  return {
    original,
    nombre,
    total,
    pesoOz: pesoOz ?? undefined,
    cantidad: cantidad || undefined,
    // "Debe 20.000" con un total de 50.000 significa que ya pagó 30.000.
    pagado: pagado ?? (total && saldo && saldo <= total ? total - saldo : undefined),
    completo,
    metodo,
    problema,
  };
}

export const esImportable = ({ estado }: FilaRevisada) =>
  estado === "Nueva" || estado === "Modificada";

/** Interpreta el texto pegado y lo compara con quienes ya están en el listado, sin guardar nada. */
export function revisarImportacion(
  listado: Listado,
  actuales: { nombre: string; total: number; pagado: number }[],
  texto: string,
  /** Los que admite el negocio. */
  metodos: readonly string[] = METODOS_PAGO,
): RevisionImportacion {
  const lineas = texto
    .split(/\r?\n/)
    // El título y el total de un listado compartido desde Cifra no son personas.
    .filter((linea) => linea.trim() && !linea.trim().startsWith(MARCA_LISTADO))
    .map((linea) => leerLinea(linea, metodos));
  const apariciones = new Map<string, number>();
  for (const { nombre } of lineas) {
    const clave = normalizar(nombre);
    if (clave) apariciones.set(clave, (apariciones.get(clave) ?? 0) + 1);
  }
  const porNombre = new Map(actuales.map((actual) => [normalizar(actual.nombre), actual]));

  const filas = lineas.map((linea, indice): FilaRevisada => {
    const clave = normalizar(linea.nombre);
    const registro = porNombre.get(clave);
    const calculado = cotizar(listado, linea);
    const totalActual = registro?.total ?? 0;
    const pagadoActual = registro?.pagado ?? 0;
    const total = linea.total ?? calculado ?? totalActual;
    const pagado = linea.completo ? total : (linea.pagado ?? pagadoActual);

    let estado: EstadoFila = "Nueva";
    if (registro) {
      estado = total !== totalActual || pagado !== pagadoActual ? "Modificada" : "Sin cambios";
    }
    let nota = linea.problema;
    if (!nota && !montoValido(total))
      nota = "Falta el valor, o un precio configurado para el peso.";
    if (!nota && pagado > total) nota = "El pago supera el total.";
    // Quien ya está así guardado puede tener productos con peso y sin él: no hay nada que revisar.
    if (!nota && estado !== "Sin cambios" && linea.total && calculado && calculado !== linea.total)
      nota = "El peso y el precio no coinciden con el valor indicado.";
    if (!nota && pagado < pagadoActual) nota = "Indica un pago inferior al que ya está registrado.";
    if (nota) estado = "Revisar";
    else if ((apariciones.get(clave) ?? 0) > 1) {
      estado = "Posible duplicado";
      nota = "Este nombre aparece varias veces en el texto.";
    }
    return {
      indice,
      original: linea.original,
      nombre: linea.nombre,
      total,
      pagado,
      pesoOz: linea.pesoOz,
      cantidad: linea.cantidad,
      metodo: linea.metodo,
      estado,
      nota,
    };
  });

  const ausentes = actuales
    .map(({ nombre }) => nombre)
    .filter((nombre) => !apariciones.has(normalizar(nombre)));
  return { filas, ausentes };
}

/** Valor según el precio del listado, si tiene precio y la medida que le corresponde. */
export function cotizar(
  listado: Listado,
  { pesoOz, cantidad }: { pesoOz?: number | null; cantidad?: number },
): number | undefined {
  if (!listado.precio) return undefined;
  if (listado.unidad === "libra") return pesoOz ? precioPorPeso(listado.precio, pesoOz) : undefined;
  return cantidad ? Math.round(cantidad * listado.precio) : undefined;
}
