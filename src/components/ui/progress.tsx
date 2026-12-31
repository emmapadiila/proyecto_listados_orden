export function Progress({ paid, total }: { paid: number; total: number }) {
  // Hacia abajo: solo marca 100 % cuando no queda saldo.
  const porcentaje = total ? Math.floor((paid / total) * 100) : 0;
  return (
    <span className="grid gap-1.5">
      <span className="flex justify-between gap-2 text-sm font-semibold text-subtle">
        <span>Progreso de cobro</span>
        <strong className="text-berry">{porcentaje}%</strong>
      </span>
      <span
        role="progressbar"
        aria-label="Progreso de cobro"
        aria-valuenow={porcentaje}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full bg-[#f3e1e6]"
      >
        <span
          className="block h-full rounded-full bg-linear-to-r from-[#b53c70] to-fuchsia-soft transition-[width] duration-500"
          style={{ width: `${porcentaje}%` }}
        />
      </span>
    </span>
  );
}
