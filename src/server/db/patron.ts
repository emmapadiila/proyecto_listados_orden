import "server-only";
import { normalizar } from "@/utils/texto";

/** Patrón LIKE que contiene el texto. Los comodines se buscan como texto; PostgREST trata `*` igual que `%`. */
export const patron = (texto: string) =>
  `%${normalizar(texto)
    .replace(/[\\%_]/g, "\\$&")
    .replaceAll("*", "_")}%`;
