"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  type ComponentProps,
  type ReactNode,
} from "react";

/** Lo que impide enviar: un mensaje suelto, o el de `revisar` con sus campos. */
export type Fallo = string | { mensaje: string; campos: Record<string, string> };

const ErrorActual = createContext<{ campo?: string; id: string }>({ id: "" });

/**
 * Formulario que relaciona el error con su campo: lo marca, lo describe y le lleva el foco.
 * Cada control se llama como su dato en el esquema: `monto`, `productos.0.concepto`.
 */
export function Formulario({
  error,
  children,
  ...props
}: ComponentProps<"form"> & { error?: Fallo }) {
  const formulario = useRef<HTMLFormElement>(null);
  const id = useId();
  const campo = typeof error === "object" ? Object.keys(error.campos)[0] : undefined;

  // `error` es otro objeto en cada intento: si se repite, el foco vuelve a ir al campo.
  useEffect(() => {
    if (campo === undefined || !error) return;
    const control = formulario.current?.elements.namedItem(campo);
    if (!(control instanceof HTMLElement)) return;
    // Un grupo de botones no recibe el foco: lo recibe el primero.
    const grupo = control instanceof HTMLFieldSetElement;
    (grupo ? control.querySelector<HTMLElement>("button, input") : control)?.focus();
  }, [error, campo]);

  return (
    <ErrorActual value={{ campo, id }}>
      <form ref={formulario} {...props}>
        {children}
      </form>
    </ErrorActual>
  );
}

/** Atributos del control `nombre` mientras tenga el error. */
export function useCampo(nombre?: string) {
  const { campo, id } = useContext(ErrorActual);
  return nombre !== undefined && nombre === campo
    ? ({ "aria-invalid": true, "aria-describedby": id } as const)
    : {};
}

/** Opciones en botones, con su título. */
export function GrupoOpciones({
  name,
  titulo,
  children,
}: {
  name: string;
  titulo: string;
  children: ReactNode;
}) {
  const { "aria-describedby": descripcion } = useCampo(name);
  return (
    <fieldset name={name} aria-describedby={descripcion} className="min-w-0">
      <legend className="mb-1.5 text-sm font-bold">{titulo}</legend>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </fieldset>
  );
}

export function FormError({ error }: { error?: Fallo }) {
  const { id } = useContext(ErrorActual);
  return error ? (
    <p
      id={id || undefined}
      role="alert"
      className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-semibold text-danger"
    >
      {typeof error === "string" ? error : error.mensaje}
    </p>
  ) : null;
}
