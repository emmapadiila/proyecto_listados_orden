"use client";

import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Aviso } from "@/components/ui/toast";
import { api } from "@/config/api";
import type { Anulable, FilaRegistro } from "@/types/api";
import type { Categoria, ClaseListado, Metodo, Movimiento } from "@/types/cobros";
import { mensajeDe } from "@/utils/errores";
import { cobrar, descartarCobro, type NuevoCobro } from "./cobros";
import { crearCache, refrescar, salirSiHaceFalta, type Cambio, type FilaCambiada } from "./cache";

export type VistaRegistro = "completo" | "abono" | "historial" | "editar" | "mensaje";

export type VentanaModal =
  | { tipo: "nuevo-listado"; clase?: ClaseListado }
  | { tipo: "agregar-persona"; listadoId: string }
  | { tipo: "importar"; listadoId: string }
  | { tipo: "opciones"; listadoId: string }
  | { tipo: "editar-listado"; listadoId: string }
  | { tipo: "duplicar"; listadoId: string }
  | { tipo: "compartir"; listadoId: string }
  | { tipo: "exportar"; listadoId: string }
  | { tipo: "archivar"; listadoId: string }
  /** Cobro rápido desde la lista. */
  | { tipo: "cobrar"; fila: FilaRegistro }
  | { tipo: "registro"; registroId: string; vista?: VistaRegistro }
  /** Sin `registroIds`, todo el dinero de `cobradorId`. */
  | { tipo: "entrega"; registroIds?: string[]; cobradorId?: string; volverA?: string }
  | { tipo: "buscar"; consulta?: string }
  /** `consulta` está presente si se llegó desde el buscador. */
  | { tipo: "perfil"; personaId: string; consulta?: string }
  | { tipo: "movimiento"; movimiento: Movimiento }
  | { tipo: "nuevo-movimiento"; clase: "gasto" | "abono" }
  | { tipo: "responsable"; responsableId?: string }
  | { tipo: "corregir-pago"; registroId: string; pagoId: string }
  | { tipo: "anular"; que: Exclude<Anulable, "pago">; id: string }
  | { tipo: "metodo"; metodo?: Metodo }
  | { tipo: "categoria"; categoria?: Categoria }
  | { tipo: "eliminar-categoria"; categoria: Categoria }
  | { tipo: "instalar" }
  | { tipo: "reiniciar" };

interface OpcionesEjecucion<T> {
  /** Sin él no se muestra aviso: el propio formulario lo dice. */
  mensaje?: string;
  /** Decide qué se vuelve a leer. */
  cambio: Cambio;
  /** Si el cambio es de una sola persona, en la lista solo se actualiza su fila. */
  fila?: (resultado: T) => FilaCambiada;
  alTerminar?: (resultado: T) => void;
}

interface ValorCifra {
  /** Fallo al actualizar datos que ya estaban en pantalla. */
  errorCarga: string | null;
  recargar: () => Promise<void>;
  /**
   * Ejecuta un cambio, actualiza lo que depende de él y muestra el aviso.
   * Devuelve el mensaje de error, o `undefined` si todo salió bien.
   */
  ejecutar: <T>(
    operacion: () => Promise<T>,
    opciones: OpcionesEjecucion<T>,
  ) => Promise<string | undefined>;
  /** Registra un pago: se ve al instante y se confirma después. Los fallos quedan a la vista. */
  cobrar: (cobro: NuevoCobro & { id?: string }) => void;
  descartarCobro: (id: string) => void;
  modal: VentanaModal | null;
  abrir: (modal: VentanaModal) => void;
  cerrar: () => void;
  aviso: Aviso | null;
  avisar: (texto: string, tono?: Aviso["tono"]) => void;
  cerrarAviso: () => void;
}

const Contexto = createContext<ValorCifra | null>(null);

export function CifraProvider({ children }: { children: ReactNode }) {
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [cache] = useState(() =>
    crearCache((error) => setErrorCarga(error === null ? null : mensajeDe(error))),
  );
  const [modal, setModal] = useState<VentanaModal | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const ventanaActual = useRef(modal);

  useEffect(() => {
    ventanaActual.current = modal;
  }, [modal]);

  useEffect(() => api.suscribir?.(() => void refrescar(cache, "todo")), [cache]);

  useEffect(() => {
    // Al volver con «Atrás», el navegador puede restaurar la página de una sesión ya cerrada.
    const alMostrar = ({ persisted }: PageTransitionEvent) => {
      if (persisted) window.location.reload();
    };
    window.addEventListener("pageshow", alMostrar);
    return () => window.removeEventListener("pageshow", alMostrar);
  }, []);

  const avisar = useCallback(
    (texto: string, tono?: Aviso["tono"]) =>
      setAviso((previo) => ({ id: (previo?.id ?? 0) + 1, texto, tono })),
    [],
  );

  const ejecutar = useCallback<ValorCifra["ejecutar"]>(
    async (operacion, { mensaje, cambio, fila, alTerminar }) => {
      const ventana = ventanaActual.current;
      try {
        const resultado = await operacion();
        await refrescar(cache, cambio, fila?.(resultado));
        if (mensaje) avisar(mensaje);
        // Si ya se cerró o se abrió otra ventana, terminar no debe cerrarla ni cambiar de página.
        if (ventanaActual.current === ventana) alTerminar?.(resultado);
      } catch (error) {
        // Puede que se aplicara, o que otra persona cambiara los datos: se muestra lo actual.
        if (!salirSiHaceFalta(error)) void refrescar(cache, cambio);
        return mensajeDe(error);
      }
    },
    [cache, avisar],
  );

  const recargar = useCallback(() => refrescar(cache, "todo"), [cache]);
  const cerrar = useCallback(() => setModal(null), []);
  const cerrarAviso = useCallback(() => setAviso(null), []);

  const valor = useMemo(
    () => ({
      errorCarga,
      recargar,
      ejecutar,
      cobrar: (cobro: NuevoCobro & { id?: string }) => void cobrar(cache, cobro, avisar),
      descartarCobro: (id: string) => descartarCobro(cache, id),
      modal,
      abrir: setModal,
      cerrar,
      aviso,
      avisar,
      cerrarAviso,
    }),
    [cache, errorCarga, recargar, ejecutar, modal, cerrar, aviso, avisar, cerrarAviso],
  );
  return (
    <QueryClientProvider client={cache}>
      <Contexto value={valor}>{children}</Contexto>
    </QueryClientProvider>
  );
}

export function useCifra(): ValorCifra {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("useCifra debe usarse dentro de CifraProvider.");
  return valor;
}

export const useConsultaNegocio = () =>
  useQuery({ queryKey: ["negocio"], queryFn: api.obtenerNegocio });
