import type { ComponentProps } from "react";
import { Icon, type NombreIcono } from "./icon";

const BASE =
  "flex min-h-11 items-center justify-center gap-2 rounded-[14px] text-sm transition active:scale-[.98] disabled:opacity-55 disabled:active:scale-100";

const VARIANTES = {
  primary:
    "bg-linear-to-br from-berry to-plum px-4 font-extrabold text-white shadow-sm enabled:hover:brightness-110",
  secondary:
    "border border-line bg-paper px-3 font-bold text-ink enabled:hover:border-berry/35 aria-pressed:bg-rosewash aria-pressed:text-berry",
  transit: "border border-line bg-transit-soft px-3 font-bold text-transit",
};

interface Props extends ComponentProps<"button"> {
  variant?: keyof typeof VARIANTES;
  icon?: NombreIcono;
}

export function Button({
  variant = "secondary",
  icon,
  type = "button",
  className = "",
  children,
  ...props
}: Props) {
  return (
    <button type={type} className={`${BASE} ${VARIANTES[variant]} ${className}`} {...props}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  );
}

/** Botón de envío: se bloquea mientras se guarda para evitar registros duplicados. */
export function SubmitButton({
  pending,
  pendingLabel = "Guardando…",
  children,
  disabled,
  ...props
}: Props & { pending: boolean; pendingLabel?: string }) {
  return (
    <Button
      type="submit"
      variant="primary"
      icon="check"
      disabled={pending || disabled}
      aria-busy={pending}
      {...props}
    >
      {pending ? pendingLabel : children}
    </Button>
  );
}

export function IconButton({
  icon,
  label,
  className = "bg-rosewash text-berry",
  ...props
}: ComponentProps<"button"> & { icon: NombreIcono; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`grid size-11 shrink-0 place-items-center rounded-full transition active:scale-95 ${className}`}
      {...props}
    >
      <Icon name={icon} size={18} />
    </button>
  );
}
