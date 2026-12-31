import { QueryCache, QueryClient, type Query, type QueryFilters } from "@tanstack/react-query";
import { api } from "@/config/api";
import type { FiltroRegistros } from "@/types/api";
import { codigoDe } from "@/utils/errores";
import { cambiarFila, type PaginasRegistros } from "@/utils/paginas";

/** Primer elemento de la clave de cada consulta. */
export type Grupo =
  | "sesion"
  | "negocio"
  | "resumen"
  | "listados"
  | "listado"
  | "registros"
  | "detalle"
  | "pagos"
  | "clientes"
  | "sugerencias"
  | "cobradores"
  | "traslados"
  | "dinero"
  | "movimientos"
  | "caja"
  | "auditoria";

const TOTALES: Grupo[] = ["resumen", "listados", "listado", "registros", "detalle"];
const DINERO: Grupo[] = ["pagos", "cobradores", "traslados", "dinero"];

/** Qué lecturas deja desactualizadas cada tipo de cambio. */
const AFECTA = {
  persona: [...TOTALES, "clientes", "sugerencias", "pagos", "movimientos"],
  pago: [...TOTALES, ...DINERO, "clientes", "movimientos", "caja"],
  entrega: [...TOTALES, ...DINERO],
  movimiento: ["movimientos", "caja"],
  listado: [...TOTALES, "pagos", "movimientos"],
  negocio: ["negocio", "sesion", "listados", "pagos", "registros", "detalle"],
  responsable: ["negocio", "sesion", "pagos"],
} satisfies Record<string, Grupo[]>;
export type Cambio = keyof typeof AFECTA | "todo";

export interface FilaCambiada {
  listadoId: string;
  registroId: string;
}

/**
 * Sin sesión o sin negocio se sale con una carga completa: así no queda nada
 * de la cuenta anterior en la memoria de la página.
 */
export function salirSiHaceFalta(error: unknown): boolean {
  const codigo = codigoDe(error);
  if (codigo === "sin_sesion") {
    const { pathname, search } = window.location;
    window.location.replace(`/ingresar?volver=${encodeURIComponent(pathname + search)}`);
  } else if (codigo === "sin_espacio") {
    window.location.replace("/crear-negocio");
  } else {
    return false;
  }
  return true;
}

/** Los datos solo viven en la memoria de la página: nunca se guardan en el dispositivo. */
export function crearCache(alFallar: (error: unknown | null) => void) {
  return new QueryClient({
    queryCache: new QueryCache({
      onError(error, consulta) {
        // Si ya había datos en pantalla, se conservan y se avisa.
        if (!salirSiHaceFalta(error) && consulta.state.data !== undefined) alFallar(error);
      },
      onSuccess: () => alFallar(null),
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // `navigator.onLine` se equivoca a menudo: se intenta siempre.
        networkMode: "always",
        refetchOnReconnect: true,
        retry: (intentos, error) => intentos < 1 && codigoDe(error) === "sin_conexion",
      },
    },
  });
}

/**
 * Para pedir la página siguiente. Por defecto, TanStack Query cancelaría la lectura en curso y
 * dejaría las páginas anteriores como estaban, quizá con saldos viejos.
 */
export const SIN_CANCELAR = { cancelRefetch: false } as const;

/**
 * Vuelve a leer lo que está en pantalla y marca como viejo lo demás. Las lecturas en curso se
 * descartan, porque pueden ser de antes del cambio. `invalidateQueries` no lo hace con las que
 * aún no tienen datos, como un filtro recién elegido: esas se empiezan de nuevo.
 */
function invalidar(cache: QueryClient, filtro: QueryFilters = {}) {
  void cache.resetQueries({
    ...filtro,
    type: "active",
    predicate: (consulta) =>
      consulta.state.data === undefined && (filtro.predicate?.(consulta) ?? true),
  });
  return cache.invalidateQueries(filtro);
}

/** Lo que ha pasado con las filas sueltas de una lista abierta. */
interface Relecturas {
  /** Última relectura pedida de cada persona. Las anteriores ya no cuentan. */
  turnos: Map<string, number>;
  /** Cuántas filas sueltas se han cambiado. El resto de cambios de la consulta son lecturas suyas. */
  aplicadas: number;
}
const relecturas = new WeakMap<Query, Relecturas>();

/**
 * Vuelve a leer una sola persona en las listas abiertas, sin descargar las páginas otra vez.
 *
 * Las respuestas pueden llegar en otro orden. Una fila solo se escribe si es la última que se
 * pidió de esa persona y la lista no se leyó mientras tanto. Si se leyó, no se puede saber cuál
 * de las dos es más reciente, y se lee todo de nuevo.
 */
async function refrescarFila(cache: QueryClient, { listadoId, registroId }: FilaCambiada) {
  const abiertas = cache
    .getQueryCache()
    .findAll({ queryKey: ["registros", listadoId], type: "active" });
  await Promise.all(
    abiertas.map(async (consulta) => {
      const { queryKey } = consulta;
      const releer = () => invalidar(cache, { queryKey, exact: true });
      const leyendo = () => consulta.state.fetchStatus !== "idle";
      const estado = relecturas.get(consulta) ?? { turnos: new Map(), aplicadas: 0 };
      relecturas.set(consulta, estado);
      const lecturas = () => consulta.state.dataUpdateCount - estado.aplicadas;

      const turno = (estado.turnos.get(registroId) ?? 0) + 1;
      estado.turnos.set(registroId, turno);
      const superada = () => estado.turnos.get(registroId) !== turno;
      if (leyendo()) return releer();

      const alEmpezar = lecturas();
      try {
        const filtro = queryKey[2] as FiltroRegistros;
        const { filas } = await api.listarRegistros(listadoId, {
          ...filtro,
          registroId,
          porPagina: 1,
        });
        if (superada()) return;
        if (leyendo() || lecturas() !== alEmpezar) return await releer();
        const datos = cache.getQueryData<PaginasRegistros>(queryKey);
        const cambiados = datos && cambiarFila(datos, registroId, filas[0]);
        if (!cambiados) return await releer();
        estado.aplicadas += 1;
        cache.setQueryData(queryKey, cambiados);
      } catch {
        if (!superada()) await releer();
      }
    }),
  );
}

/**
 * Marca como viejo lo que afecta un cambio. Solo se vuelve a leer lo que está en pantalla;
 * lo demás se lee cuando se abra. La promesa termina cuando el detalle abierto y la fila que
 * cambió están al día: así el siguiente cobro a esa persona parte del saldo correcto.
 */
export async function refrescar(cache: QueryClient, cambio: Cambio, fila?: FilaCambiada) {
  if (cambio === "todo") return invalidar(cache);
  const grupos = new Set<unknown>([...AFECTA[cambio], "auditoria"]);
  // Una lista larga que ya no se ve empezará de nuevo por la primera página. Lo que se estaba
  // leyendo al cerrar una pantalla se descarta: llegaría después, pero con datos de antes.
  cache.removeQueries({
    type: "inactive",
    predicate: ({ queryKey, state }) =>
      grupos.has(queryKey[0]) &&
      (state.fetchStatus !== "idle" || ((state.data as PaginasRegistros)?.pages?.length ?? 0) > 1),
  });
  const filaAlDia = fila && refrescarFila(cache, fila);
  void invalidar(cache, {
    predicate: (consulta) => {
      const [grupo, listadoId] = consulta.queryKey;
      const porFila = grupo === "registros" && listadoId === fila?.listadoId && consulta.isActive();
      return grupos.has(grupo) && grupo !== "detalle" && !porFila;
    },
  });
  await Promise.all([
    filaAlDia,
    grupos.has("detalle") && invalidar(cache, { queryKey: ["detalle"] }),
  ]);
}
