"use client";

import { useEffect } from "react";

/** Activa la instalación y la página sin conexión. En desarrollo estorbaría a la recarga. */
export function RegistrarSw() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((error: unknown) => console.warn("No se pudo registrar el service worker:", error));
  }, []);
  return null;
}
