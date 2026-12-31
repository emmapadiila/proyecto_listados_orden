import type { ReactNode } from "react";

export const TONOS = {
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  danger: "bg-danger-soft text-danger",
  transit: "bg-transit-soft text-transit",
  brand: "bg-rosewash text-berry",
  neutral: "bg-canvas text-subtle",
};
export type Tono = keyof typeof TONOS;

export function Badge({ tone = "ok", children }: { tone?: Tono; children: ReactNode }) {
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs font-extrabold ${TONOS[tone]}`}
    >
      {children}
    </span>
  );
}

/** Mensaje destacado dentro de una tarjeta o un formulario. */
export function Notice({
  tone,
  children,
  role,
}: {
  tone: Tono;
  children: ReactNode;
  role?: string;
}) {
  return (
    <p role={role} className={`rounded-xl px-3 py-2 text-sm ${TONOS[tone]}`}>
      {children}
    </p>
  );
}

export function FormError({ error }: { error?: string }) {
  return error ? (
    <p
      role="alert"
      className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-semibold text-danger"
    >
      {error}
    </p>
  ) : null;
}
