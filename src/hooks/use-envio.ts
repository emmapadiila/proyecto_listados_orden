"use client";

import { useRef, useState } from "react";
import type { Fallo } from "@/components/ui/formulario";

/** Estado de envío de un formulario: error, espera y bloqueo de envíos repetidos. */
export function useEnvio() {
  const [error, setError] = useState<Fallo>();
  const [pendiente, setPendiente] = useState(false);
  const ocupado = useRef(false);

  async function enviar(operacion: () => Promise<Fallo | undefined>): Promise<boolean> {
    if (ocupado.current) return false;
    ocupado.current = true;
    setPendiente(true);
    setError(undefined);
    const fallo = await operacion();
    ocupado.current = false;
    setPendiente(false);
    setError(fallo);
    return !fallo;
  }

  return { error, setError, pendiente, enviar };
}
