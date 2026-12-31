"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { IconButton } from "./button";

/** Hoja inferior en móvil y ventana centrada en pantallas mayores. */
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const presionadoFuera = useRef(false);
  /** Tocar fuera por error no debe borrar lo que se está escribiendo. */
  const escrito = useRef(false);

  useLayoutEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    const previo = document.activeElement;
    const desborde = document.body.style.overflow;
    elemento.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      elemento.close();
      document.body.style.overflow = desborde;
      if (previo instanceof HTMLElement && previo.isConnected) previo.focus();
    };
  }, []);

  // Al cambiar de contenido, el foco va al primer campo.
  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    escrito.current = false;
    elemento.scrollTo(0, 0);
    const cierre = elemento.querySelector<HTMLElement>("[data-close]");
    const enfocar = () => {
      const inicial = elemento.querySelector<HTMLElement>("[data-initial]");
      inicial?.focus();
      return Boolean(inicial);
    };
    if (enfocar()) return;
    cierre?.focus();
    // El contenido puede llegar después, al descargarse el formulario o sus datos.
    const observador = new MutationObserver(() => {
      const enUso = document.activeElement;
      if (enUso !== cierre && enUso !== document.body && enUso !== elemento)
        observador.disconnect();
      else if (enfocar()) observador.disconnect();
    });
    observador.observe(elemento, { childList: true, subtree: true });
    return () => observador.disconnect();
  }, [title]);

  return (
    <dialog
      ref={dialogo}
      aria-labelledby="modal-title"
      onCancel={(evento) => {
        evento.preventDefault();
        onClose();
      }}
      onInput={() => {
        escrito.current = true;
      }}
      onPointerDown={(evento) => {
        presionadoFuera.current = evento.target === evento.currentTarget;
      }}
      onClick={(evento) => {
        // Seleccionar texto y soltar fuera no debe cerrar el formulario.
        const fuera = presionadoFuera.current && evento.target === evento.currentTarget;
        if (fuera && !escrito.current) onClose();
      }}
      className="fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[90dvh] w-full max-w-lg animate-sheet overflow-y-auto overscroll-contain rounded-t-[28px] border border-petal/60 bg-paper p-0 text-ink shadow-float backdrop:bg-plum-deep/55 sm:inset-y-0 sm:my-auto sm:h-fit sm:animate-dialog sm:rounded-[28px]"
    >
      <div className="px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6">
        <span
          aria-hidden="true"
          className="mx-auto mb-3 block h-1 w-9 rounded-full bg-petal sm:hidden"
        />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2
            id="modal-title"
            className="min-w-0 font-display text-[27px] leading-tight font-semibold tracking-tight break-words text-plum-deep"
          >
            {title}
          </h2>
          <IconButton data-close icon="close" label="Cerrar" onClick={onClose} />
        </div>
        {children}
      </div>
    </dialog>
  );
}
