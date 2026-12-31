interface Props<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** `outline` para el filtro principal de una pantalla. */
  variant?: "soft" | "outline";
  /** En el celular se desplazan en una sola fila. */
  deslizable?: boolean;
}

export function FilterChips<T extends string>({
  label,
  options,
  value,
  onChange,
  variant = "soft",
  deslizable = false,
}: Props<T>) {
  const estilos =
    variant === "outline"
      ? {
          base: "border px-4 font-extrabold",
          on: "border-petal bg-rosewash text-berry",
          off: "border-line bg-paper text-subtle hover:border-berry/35",
        }
      : {
          base: "px-3 font-bold",
          on: "bg-rosewash text-berry",
          off: "bg-canvas text-subtle hover:bg-rosewash/60",
        };
  return (
    <div
      role="group"
      aria-label={label}
      className={`flex gap-1.5 ${deslizable ? "-mx-3 [scrollbar-width:none] overflow-x-auto px-3 py-0.5 sm:mx-0 sm:flex-wrap sm:px-0" : "flex-wrap"}`}
    >
      {options.map((opcion) => (
        <button
          key={opcion.value}
          type="button"
          aria-pressed={opcion.value === value}
          onClick={() => onChange(opcion.value)}
          className={`min-h-11 shrink-0 rounded-full text-sm transition active:scale-95 ${estilos.base} ${opcion.value === value ? estilos.on : estilos.off}`}
        >
          {opcion.label}
        </button>
      ))}
    </div>
  );
}
