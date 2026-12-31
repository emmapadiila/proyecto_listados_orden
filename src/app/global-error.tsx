"use client";

import { PantallaError } from "@/components/layouts/pantalla-error";
import "./globals.css";

/** Solo aparece si falla el armazón de la aplicación, así que trae su propio documento. */
export default function GlobalError(props: { error: unknown; retry: () => void }) {
  return (
    <html lang="es-CO">
      <body className="bg-canvas font-sans text-ink">
        <title>Error · Cifra</title>
        <PantallaError {...props} />
      </body>
    </html>
  );
}
