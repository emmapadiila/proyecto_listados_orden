import "server-only";

type Camel<S extends string> = S extends `${infer A}_${infer B}`
  ? `${A}${Capitalize<Camel<B>>}`
  : S;
export type EnCamel<T> = { [K in keyof T as K extends string ? Camel<K> : K]: T[K] };

/** Pasa las columnas de una fila de `mi_columna` a `miColumna`. No entra en los valores. */
export const aCamel = <T extends object>(fila: T) =>
  Object.fromEntries(
    Object.entries(fila).map(([clave, valor]) => [
      clave.replace(/_([a-z])/g, (_, letra: string) => letra.toUpperCase()),
      valor,
    ]),
  ) as EnCamel<T>;
