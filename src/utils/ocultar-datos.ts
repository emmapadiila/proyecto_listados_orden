const MAXIMO = 300;

/** Quita de un mensaje técnico lo que podría ser de una persona: correos, textos citados y cifras. */
export const ocultarDatos = (texto: string) =>
  texto
    .slice(0, 2_000)
    .replace(/[^\s@"'(]+@[^\s@"')]+/g, "[correo]")
    .replace(/[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}/gi, ":id")
    .replace(/"[^"]*"|'[^']*'|«[^»]*»|\([^()]*\)=\([^()]*\)/g, "[texto]")
    .replace(/([?#]).*$/s, "$1…")
    .replace(/\d[\d.,]{2,}/g, "#")
    .slice(0, MAXIMO);
