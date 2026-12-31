const LOCAL = "es-CO";
const corta = new Intl.DateTimeFormat(LOCAL, { day: "numeric", month: "short" });
const larga = new Intl.DateTimeFormat(LOCAL, { weekday: "long", day: "numeric", month: "long" });
const hora = new Intl.DateTimeFormat(LOCAL, { hour: "numeric", minute: "2-digit" });
const diaSemana = new Intl.DateTimeFormat(LOCAL, { weekday: "short" });
const conAnio = new Intl.DateTimeFormat(LOCAL, { day: "numeric", month: "short", year: "numeric" });
const completa = new Intl.DateTimeFormat(LOCAL, {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

type Fecha = string | Date;

/** "24 de dic de 2026" → "24 dic 2026" */
const sinDe = (texto: string) => texto.replaceAll(" de ", " ");

export const fechaCorta = (fecha: Fecha) => sinDe(corta.format(new Date(fecha)));
export const fechaLarga = (fecha: Fecha) => larga.format(new Date(fecha));
export const fechaHora = (fecha: Fecha) => sinDe(completa.format(new Date(fecha)));
export const soloHora = (fecha: Fecha) => hora.format(new Date(fecha));
export const nombreDia = (fecha: Fecha) => diaSemana.format(new Date(fecha));

/** "2027-01-15" → "15 ene 2027" */
export const fechaDia = (dia: string) => sinDe(conAnio.format(deDia(dia)));

const diaIso = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Bogota",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
/** Día en Colombia (AAAA-MM-DD), igual que lo calcula la base de datos. Por defecto, hoy. */
export const diaColombia = (fecha: Fecha = new Date()) => diaIso.format(new Date(fecha));

/** Suma días a una fecha AAAA-MM-DD. */
export function sumarDias(dia: string, dias: number): string {
  const [anio = 0, mes = 1, numero = 1] = dia.split("-").map(Number);
  return new Date(Date.UTC(anio, mes - 1, numero + dias)).toISOString().slice(0, 10);
}

/** "2027-01-15" como fecha local, para darle formato. */
export function deDia(dia: string): Date {
  const [anio = 0, mes = 1, numero = 1] = dia.split("-").map(Number);
  return new Date(anio, mes - 1, numero);
}

export const hoy = () => new Date();

/** Fecha y hora actuales en el formato de `<input type="datetime-local">`. */
export function ahoraLocal(): string {
  const fecha = new Date();
  return new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** Hora local escrita en un formulario, como texto ISO. Vacío si no es una fecha. */
export function aInstante(local: string): string {
  const fecha = new Date(local);
  return Number.isNaN(fecha.getTime()) ? "" : fecha.toISOString();
}
