import { Icon, type NombreIcono } from "./icon";

export interface Stat {
  label: string;
  value: string | number;
  icon: NombreIcono;
}

const TONOS = ["bg-vanilla text-plum", "bg-rosewash text-berry", "bg-peach text-plum"];

export function StatCards({ stats }: { stats: Stat[] }) {
  return (
    <ul className="grid grid-cols-3 gap-1.5 sm:gap-4">
      {stats.map(({ label, value, icon }, indice) => (
        <li
          key={label}
          className="flex min-w-0 flex-col items-start gap-2 rounded-[18px] border border-line bg-paper p-2.5 shadow-card sm:flex-row sm:items-center sm:gap-3 sm:rounded-[24px] sm:p-4"
        >
          <span
            className={`grid size-8 shrink-0 place-items-center rounded-[11px] sm:size-11 ${TONOS[indice % TONOS.length]}`}
          >
            <Icon name={icon} size={17} />
          </span>
          <div className="min-w-0">
            <p className="text-sm leading-tight font-semibold text-subtle">{label}</p>
            <p className="mt-1 text-[15px] leading-tight font-extrabold tracking-tight break-words sm:text-xl xl:text-2xl">
              {value}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
