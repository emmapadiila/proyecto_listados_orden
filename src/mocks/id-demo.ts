const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/;

/**
 * Identificador de un dato de ejemplo: siempre el mismo UUID para el mismo nombre.
 * La demostración pasa así por las mismas validaciones que el servidor.
 */
export function idDemo(nombre: string): string {
  if (UUID.test(nombre)) return nombre;
  let digitos = "";
  for (let parte = 0; parte < 4; parte++) {
    // FNV-1a: basta para que unos cientos de nombres conocidos no se repitan.
    let hash = 0x811c9dc5;
    for (const letra of `${parte}${nombre}`) {
      hash = Math.imul(hash ^ letra.codePointAt(0)!, 0x01000193) >>> 0;
    }
    digitos += hash.toString(16).padStart(8, "0");
  }
  return `${digitos.slice(0, 8)}-${digitos.slice(8, 12)}-4${digitos.slice(13, 16)}-8${digitos.slice(17, 20)}-${digitos.slice(20)}`;
}

/** Los datos guardados por versiones anteriores usaban nombres como `pollos-2`. */
export const conIdsActuales = (clave: string, valor: unknown) =>
  typeof valor === "string" && valor && /^id$|Id$|Por$/.test(clave) ? idDemo(valor) : valor;
