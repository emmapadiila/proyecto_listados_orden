import type { ReactNode } from "react";
import { Icon, type NombreIcono } from "./icon";

export function EmptyState({
  icon,
  title,
  description,
  children,
}: {
  icon: NombreIcono;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="grid justify-items-center gap-2 px-4 py-8 text-center">
      <span className="grid size-11 place-items-center rounded-xl bg-rosewash text-berry">
        <Icon name={icon} />
      </span>
      <p className="font-extrabold">{title}</p>
      <p className="max-w-72 text-sm text-subtle">{description}</p>
      {children && <div className="mt-2">{children}</div>}
    </div>
  );
}
