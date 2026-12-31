import { MutationObserver, skipToken, useQuery, type QueryClient } from "@tanstack/react-query";
import { api } from "@/config/api";
import { formatoCop } from "@/utils/dinero";
import { codigoDe, mensajeDe } from "@/utils/errores";
import { empezar, terminar, type Cobro } from "@/utils/cobros";
import { refrescar, salirSiHaceFalta } from "./cache";

/**
 * Cobros optimistas: el saldo baja al instante y el servidor confirma después.
 *
 * No se cambian las filas leídas ni se guarda una copia para restaurarla: esa copia borraría los
 * pagos que llegaran mientras tanto. Los cobros en curso van en una lista aparte y se descuentan
 * al mostrar. Deshacer uno es quitarlo de la lista.
 */
const CLAVE = ["cobros"];
const NINGUNO: Cobro[] = [];

export type NuevoCobro = Omit<Cobro, "id" | "estado" | "error">;
type Avisar = (texto: string, tono?: "error") => void;

/** Fallos en los que repetir lo mismo puede funcionar. En los demás hay que revisar el saldo. */
const REINTENTABLES = new Set([
  "sin_conexion",
  "reintentar",
  "error_interno",
  "demasiados_intentos",
]);

export const cobrosDe = (cache: QueryClient) => cache.getQueryData<Cobro[]>(CLAVE) ?? NINGUNO;

function cambiar(cache: QueryClient, cambio: (cobros: Cobro[]) => Cobro[]) {
  // Un cobro fallido espera a la persona el tiempo que haga falta.
  cache.setQueryDefaults(CLAVE, { gcTime: Infinity });
  cache.setQueryData<Cobro[]>(CLAVE, cambio(cobrosDe(cache)));
}

const nombreDe = ({ datos, monto }: NuevoCobro) =>
  datos.monto === null ? "Pago completo" : `Abono de ${formatoCop(monto)}`;

/** Lo muestra ya y lo envía. Para reintentar uno fallido, se pasa ese mismo cobro. */
export async function cobrar(
  cache: QueryClient,
  nuevo: NuevoCobro & { id?: string },
  avisar: Avisar,
) {
  const cobro = { ...nuevo, id: nuevo.id ?? crypto.randomUUID() };
  const { id, registroId, listadoId, datos } = cobro;
  const mutacion = new MutationObserver(cache, {
    mutationKey: CLAVE,
    // Los de una misma persona van en fila: el segundo puede depender del saldo que deja el primero.
    scope: { id: `cobro-${registroId}` },
    networkMode: "always",
    mutationFn: () => api.registrarPago(registroId, datos),
    onMutate: () => cambiar(cache, (cobros) => empezar(cobros, cobro)),
    onSuccess: async () => {
      // Se retira cuando el saldo leído ya lo incluye: así la cifra no salta.
      await refrescar(cache, "pago", { registroId, listadoId });
      cambiar(cache, (cobros) => terminar(cobros, id));
      avisar(`${nombreDe(cobro)} registrado.`);
    },
    onError: (error) => {
      if (salirSiHaceFalta(error)) return;
      const reintentable = REINTENTABLES.has(codigoDe(error) ?? "");
      cambiar(cache, (cobros) => terminar(cobros, id, { mensaje: mensajeDe(error), reintentable }));
      avisar(`No se guardó el pago de ${cobro.cliente}.`, "error");
      // Puede que otra persona cobrara, o que este sí se aplicara y se perdiera la respuesta.
      void refrescar(cache, "pago");
    },
  });
  await mutacion.mutate().catch(() => undefined);
}

export const descartarCobro = (cache: QueryClient, id: string) =>
  cambiar(cache, (cobros) => cobros.filter((cobro) => cobro.id !== id));

export const useCobros = () =>
  useQuery<Cobro[]>({ queryKey: CLAVE, queryFn: skipToken }).data ?? NINGUNO;
