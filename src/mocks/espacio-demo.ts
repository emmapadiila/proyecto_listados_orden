import type { EntradaAuditoria, SeccionAuditoria } from "@/types/api";
import {
  METODOS_PAGO,
  type Categoria,
  type Espacio,
  type Metodo,
  type Preferencias,
} from "@/types/cobros";
import { normalizar } from "@/utils/texto";
import { idDemo } from "./id-demo";

export interface EntradaDemo extends EntradaAuditoria {
  seccion: SeccionAuditoria;
  autorId: string;
}

/** Lo que se guarda en el navegador. Lo opcional falta en los datos de versiones anteriores. */
export interface EspacioDemo extends Espacio {
  nombre?: string;
  preferencias?: Preferencias;
  categorias?: Categoria[];
  metodos?: Metodo[];
  auditoria?: EntradaDemo[];
}

const METODOS: Metodo[] = METODOS_PAGO.map((nombre) => ({
  id: idDemo(`metodo-${normalizar(nombre)}`),
  nombre,
  activo: true,
  propio: false,
}));

export const metodosDe = ({ metodos }: EspacioDemo) => metodos ?? METODOS;
export const preferenciasDe = ({ preferencias }: EspacioDemo): Preferencias =>
  preferencias ?? { moneda: "COP" };
