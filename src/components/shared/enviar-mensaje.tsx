"use client";

import { FormError } from "@/components/ui/formulario";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CONTROL, Field } from "@/components/ui/fields";
import { Icon } from "@/components/ui/icon";
import { useCifra } from "@/hooks/use-cifra";
import { enlaceWhatsApp } from "@/utils/mensajes";

/** Texto editable que se envía por WhatsApp o se copia. Cifra no envía nada por su cuenta. */
export function EnviarMensaje({ inicial }: { inicial: string }) {
  const { avisar } = useCifra();
  const [texto, setTexto] = useState(inicial);
  const [error, setError] = useState<string>();
  const enlace = enlaceWhatsApp(texto);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setError(undefined);
      avisar("Mensaje copiado.");
      return true;
    } catch {
      setError("El navegador no permitió copiar. Selecciona el texto y cópialo a mano.");
      return false;
    }
  }

  /** Un listado largo no cabe en un enlace: se usa el menú del teléfono o el portapapeles. */
  async function compartirLargo() {
    if (navigator.share) {
      try {
        await navigator.share({ text: texto });
        return;
      } catch (fallo) {
        if (fallo instanceof DOMException && fallo.name === "AbortError") return;
      }
    }
    if (await copiar()) avisar("Mensaje copiado. Pégalo en WhatsApp.");
  }

  const estilo =
    "flex min-h-12 items-center justify-center gap-2 rounded-[14px] bg-linear-to-br from-berry to-plum px-4 text-sm font-extrabold text-white shadow-sm transition hover:brightness-110 active:scale-[.98]";
  return (
    <div className="grid gap-3">
      <Field label="Mensaje">
        <textarea
          rows={10}
          value={texto}
          onChange={(evento) => setTexto(evento.target.value)}
          className={`${CONTROL} py-3 text-sm leading-relaxed font-medium`}
        />
      </Field>
      <FormError error={error} />
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {enlace ? (
          <a href={enlace} target="_blank" rel="noopener noreferrer" className={estilo}>
            <Icon name="message" size={18} /> Abrir WhatsApp
          </a>
        ) : (
          <button type="button" className={estilo} onClick={() => void compartirLargo()}>
            <Icon name="share" size={18} /> Compartir texto
          </button>
        )}
        <Button icon="copy" onClick={() => void copiar()}>
          Copiar
        </Button>
      </div>
      <p className="text-sm text-subtle">
        Se abre WhatsApp con el texto listo. Tú eliges a quién enviarlo.
      </p>
    </div>
  );
}
