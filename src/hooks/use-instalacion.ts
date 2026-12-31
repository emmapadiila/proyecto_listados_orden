"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

interface EventoInstalacion extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const CONSULTA = "(display-mode: standalone)";

/** Instalación como aplicación en el dispositivo (PWA). */
export function useInstalacion() {
  const [evento, setEvento] = useState<EventoInstalacion | null>(null);
  const instalada = useSyncExternalStore(
    (alCambiar) => {
      const consulta = window.matchMedia(CONSULTA);
      consulta.addEventListener("change", alCambiar);
      return () => consulta.removeEventListener("change", alCambiar);
    },
    () => window.matchMedia(CONSULTA).matches,
    () => false,
  );

  useEffect(() => {
    const guardar = (nuevo: Event) => {
      nuevo.preventDefault();
      setEvento(nuevo as EventoInstalacion);
    };
    window.addEventListener("beforeinstallprompt", guardar);
    return () => window.removeEventListener("beforeinstallprompt", guardar);
  }, []);

  async function instalar() {
    await evento?.prompt();
    const respuesta = await evento?.userChoice;
    setEvento(null);
    return respuesta?.outcome === "accepted";
  }

  return { instalada, instalar: evento ? instalar : undefined };
}
