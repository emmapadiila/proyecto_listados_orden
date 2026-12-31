"use client";

import { keepPreviousData, useInfiniteQuery, useQuery, type QueryKey } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, sesion } from "@/config/api";
import type {
  ConsultaDetalle,
  Detalle,
  FiltroAuditoria,
  FiltroClientes,
  FiltroListados,
  FiltroMovimientos,
  FiltroPagos,
  FiltroRegistros,
  Negocio,
  Pagina,
} from "@/types/api";
import type { Espacio, Responsable } from "@/types/cobros";
import { diaColombia, sumarDias } from "@/utils/fechas";
import { paginaSiguiente, unirPaginas } from "@/utils/paginas";
import {
  calcularEstadoDinero,
  esAdministrador,
  responsableActivo,
  type EstadoDinero,
} from "@/utils/saldos";
import { filaConCobros } from "@/utils/cobros";
import type { Grupo } from "./cache";
import { useCobros } from "./cobros";
import { useConsultaNegocio } from "./use-cifra";

/** Espera a que se deje de escribir antes de buscar. */
export function useRetardado<T>(valor: T, espera = 300): T {
  const [retardado, setRetardado] = useState(valor);
  useEffect(() => {
    const reloj = window.setTimeout(() => setRetardado(valor), espera);
    return () => window.clearTimeout(reloj);
  }, [valor, espera]);
  return retardado;
}

/** El negocio ya cargado. Las pantallas solo se muestran después de tenerlo. */
export function useNegocio(): { negocio: Negocio; activo: Responsable; esAdmin: boolean } {
  const { data: negocio } = useConsultaNegocio();
  if (!negocio) throw new Error("useNegocio debe usarse cuando el negocio ya cargó.");
  const activo = responsableActivo(negocio);
  return { negocio, activo, esAdmin: esAdministrador(activo) };
}

type Clave = [Grupo, ...unknown[]];

/** Lista que se lee por partes. `leer` declara el tipo de `pagina`: así se deduce el de las filas. Al cambiar el filtro se conserva lo anterior mientras llega lo nuevo. */
function usePaginas<T, Extra = unknown>(
  clave: Clave,
  leer: (pagina: number, senal: AbortSignal) => Promise<Pagina<T> & Extra>,
  idDe: (fila: NoInfer<T>) => string,
) {
  const consulta = useInfiniteQuery({
    queryKey: clave as QueryKey,
    // Al cambiar el filtro, la señal cancela la lectura del anterior.
    queryFn: ({ pageParam, signal }) => leer(pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: paginaSiguiente,
    placeholderData: keepPreviousData,
  });
  const paginas = consulta.data?.pages;
  const filas = useMemo(() => unirPaginas<T>(paginas, idDe), [paginas, idDe]);
  return { ...consulta, filas, ultima: paginas?.at(-1), total: paginas?.at(-1)?.total ?? 0 };
}

const porId = ({ id }: { id: string }) => id;
const porRegistro = ({ registroId }: { registroId: string }) => registroId;
const porPago = ({ pagoId }: { pagoId: string }) => pagoId;
const porCliente = ({ clienteId }: { clienteId: string }) => clienteId;

export const useSesion = () => useQuery({ queryKey: ["sesion"], queryFn: sesion.obtener });

export const useResumen = () => useQuery({ queryKey: ["resumen"], queryFn: api.obtenerResumen });

export const useListados = (filtro: FiltroListados) =>
  usePaginas(
    ["listados", filtro],
    (pagina: number, senal: AbortSignal) => api.listarListados({ ...filtro, pagina }, senal),
    porId,
  );

export const useListado = (id?: string) =>
  useQuery({
    queryKey: ["listado", id],
    queryFn: () => api.obtenerListado(id!),
    enabled: Boolean(id),
  });

export function useRegistros(listadoId: string, filtro: FiltroRegistros) {
  const cobros = useCobros();
  const consulta = usePaginas(
    ["registros", listadoId, filtro],
    (pagina: number, senal: AbortSignal) =>
      api.listarRegistros(listadoId, { ...filtro, pagina }, senal),
    porRegistro,
  );
  const { filas: leidas } = consulta;
  const filas = useMemo(() => leidas.map((fila) => filaConCobros(fila, cobros)), [leidas, cobros]);
  return { ...consulta, filas };
}

export const usePagos = (filtro: FiltroPagos) =>
  usePaginas(
    ["pagos", filtro],
    (pagina: number, senal: AbortSignal) => api.listarPagos({ ...filtro, pagina }, senal),
    porPago,
  );

export const useClientes = (filtro: FiltroClientes) =>
  usePaginas(
    ["clientes", filtro],
    (pagina: number, senal: AbortSignal) => api.listarClientes({ ...filtro, pagina }, senal),
    porCliente,
  );

export const useMovimientos = (filtro: FiltroMovimientos) =>
  usePaginas(
    ["movimientos", filtro],
    (pagina: number, senal: AbortSignal) => api.listarMovimientos({ ...filtro, pagina }, senal),
    porId,
  );

export const useAuditoria = (filtro: FiltroAuditoria) =>
  usePaginas(
    ["auditoria", filtro],
    (pagina: number, senal: AbortSignal) => api.listarAuditoria({ ...filtro, pagina }, senal),
    porId,
  );

export const useTraslados = () =>
  usePaginas(
    ["traslados"],
    (pagina: number) => api.listarTraslados({ pagina, porPagina: 30 }),
    porId,
  );

export const useCobradores = () =>
  useQuery({ queryKey: ["cobradores"], queryFn: api.listarCobradores });

export const useDinero = (consulta: { registroIds?: string[]; cobradorId?: string }) =>
  useQuery({
    queryKey: ["dinero", consulta],
    queryFn: () => api.consultarDinero(consulta),
    // Es dinero que se va a mover: siempre se lee de nuevo.
    staleTime: 0,
  });

/** Saldo de siempre y los días de los últimos `dias`. */
export function useCaja(dias: number) {
  const desde = sumarDias(diaColombia(), 1 - dias);
  return useQuery({
    queryKey: ["caja", desde],
    queryFn: () => api.obtenerCaja(desde),
    placeholderData: keepPreviousData,
    // Mientras llega un período más corto se muestra el anterior, ya recortado.
    select: (caja) => ({ ...caja, dias: caja.dias.filter(({ dia }) => dia >= desde) }),
  });
}

/** Personas parecidas a lo que se escribe, y si alguna ya está en el listado. */
export function useSugerencias(listadoId: string, nombre: string) {
  const q = useRetardado(nombre.trim(), 250);
  return useQuery({
    queryKey: ["sugerencias", listadoId, q],
    queryFn: async ({ signal }) => {
      const [clientes, enListado] = await Promise.all([
        api.listarClientes({ q, porPagina: 5 }, signal),
        api.listarRegistros(listadoId, { q, porPagina: 5 }, signal),
      ]);
      return {
        clientes: clientes.filas.map(({ clienteId, nombre: hallado }) => ({
          id: clienteId,
          nombre: hallado,
        })),
        enListado: enListado.filas.map(({ cliente }) => cliente),
      };
    },
    enabled: q.length > 1,
    placeholderData: keepPreviousData,
  });
}

/** Historial completo de un registro o de una persona. Sin consulta no lee nada. */
export function useDetalle(consulta?: ConsultaDetalle) {
  const lectura = useInfiniteQuery({
    queryKey: ["detalle", consulta],
    queryFn: ({ pageParam }) =>
      api.obtenerDetalle(
        "clienteId" in consulta! ? { ...consulta, pagina: pageParam, porPagina: 10 } : consulta!,
      ),
    initialPageParam: 1,
    getNextPageParam: ({ total }, paginas) =>
      paginas.reduce((suma, { registros }) => suma + registros.length, 0) < total
        ? paginas.length + 1
        : undefined,
    enabled: Boolean(consulta),
  });
  const detalle = useMemo((): Detalle | undefined => {
    const paginas = lectura.data?.pages;
    const primera = paginas?.[0];
    if (!paginas || !primera) return undefined;
    return {
      ...primera,
      listados: paginas.flatMap(({ listados }) => listados),
      personas: paginas.flatMap(({ personas }) => personas),
      registros: paginas.flatMap(({ registros }) => registros),
      entregas: paginas.flatMap(({ entregas }) => entregas),
      confirmaciones: paginas.flatMap(({ confirmaciones }) => confirmaciones),
    };
  }, [lectura.data]);
  return { ...lectura, detalle };
}

const ContextoDetalle = createContext<Detalle | null>(null);

export const ProveedorDetalle = ({
  detalle,
  children,
}: {
  detalle: Detalle;
  children: ReactNode;
}) => <ContextoDetalle value={detalle}>{children}</ContextoDetalle>;

/** El detalle abierto, con los responsables del negocio. Solo dentro de `ProveedorDetalle`. */
export function useEspacio(): {
  espacio: Espacio & Pick<Detalle, "total" | "cliente">;
  dinero: EstadoDinero;
  activo: Responsable;
} {
  const detalle = useContext(ContextoDetalle);
  if (!detalle) throw new Error("useEspacio debe usarse dentro de ProveedorDetalle.");
  const { negocio, activo } = useNegocio();
  const espacio = useMemo(
    () => ({
      ...detalle,
      responsables: negocio.responsables,
      responsableActivoId: negocio.responsableActivoId,
      movimientos: [],
    }),
    [detalle, negocio],
  );
  const dinero = useMemo(() => calcularEstadoDinero(espacio), [espacio]);
  return { espacio, dinero, activo };
}
