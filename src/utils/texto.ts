/** Texto comparable: sin tildes, mayúsculas ni espacios repetidos. */
export const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");

export const iniciales = (nombre: string) =>
  nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte[0] ?? "")
    .join("")
    .toUpperCase();

/** plural(1, "persona") → "1 persona" */
export const plural = (cantidad: number, singular: string, varios = `${singular}s`) =>
  `${cantidad} ${cantidad === 1 ? singular : varios}`;
