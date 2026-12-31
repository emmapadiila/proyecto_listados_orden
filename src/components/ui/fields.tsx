"use client";

import type { ComponentProps, ReactNode } from "react";
import { formatoCop, leerCop } from "@/utils/dinero";
import { useCampo } from "./formulario";
import { Icon } from "./icon";

export const CONTROL =
  "min-h-11 w-full min-w-0 rounded-[14px] border border-line bg-paper px-3 text-base font-semibold text-ink transition-colors placeholder:font-medium placeholder:text-subtle/85 focus:border-berry/50 aria-invalid:border-danger";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 content-start gap-1.5 text-sm font-bold">
      {label}
      {children}
    </label>
  );
}

export function Input({ className = "", ...props }: ComponentProps<"input">) {
  return <input className={`${CONTROL} ${className}`} {...useCampo(props.name)} {...props} />;
}

export function Select({ className = "", ...props }: ComponentProps<"select">) {
  return <select className={`${CONTROL} ${className}`} {...useCampo(props.name)} {...props} />;
}

export function Textarea(props: ComponentProps<"textarea">) {
  return <textarea className={`${CONTROL} py-3`} {...useCampo(props.name)} {...props} />;
}

interface MoneyProps extends Omit<ComponentProps<"input">, "value" | "onChange"> {
  value: string;
  onValue: (texto: string) => void;
}

/** Importe en pesos: al salir del campo, "50000" pasa a "$50.000". */
export function MoneyInput({ value, onValue, className = "", ...props }: MoneyProps) {
  return (
    <input
      inputMode="numeric"
      autoComplete="off"
      className={`${CONTROL} ${className}`}
      value={value}
      onChange={(evento) => onValue(evento.target.value)}
      onBlur={() => {
        const monto = leerCop(value);
        if (monto) onValue(formatoCop(monto));
      }}
      {...useCampo(props.name)}
      {...props}
    />
  );
}

export function SearchField({
  value,
  onValue,
  label,
  placeholder,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange"> & {
  value: string;
  onValue: (texto: string) => void;
  label: string;
}) {
  return (
    <div className="flex min-h-11 min-w-0 items-center gap-2 rounded-[14px] border border-line bg-paper pl-3 text-subtle transition-colors focus-within:border-berry/50 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-berry">
      <span className="text-berry">
        <Icon name="search" size={18} />
      </span>
      <input
        aria-label={label}
        value={value}
        onChange={(evento) => onValue(evento.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        className="min-h-11 min-w-0 flex-1 bg-transparent text-base text-ink outline-none"
        {...props}
      />
      {value ? (
        <button
          type="button"
          aria-label="Borrar búsqueda"
          onClick={() => onValue("")}
          className="grid size-11 shrink-0 place-items-center text-berry"
        >
          <Icon name="close" size={16} />
        </button>
      ) : (
        <span className="w-1" />
      )}
    </div>
  );
}
