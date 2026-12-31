import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./icon";

interface Props {
  title: string;
  description: string;
  kicker?: string;
  back?: { href: string; label: string };
  /** Contenido bajo la descripción. */
  children?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({ title, description, kicker, back, children, actions }: Props) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        {kicker && (
          <p className="mb-1 flex items-center gap-2 text-xs font-extrabold tracking-[0.13em] text-berry uppercase">
            <Icon name="sparkle" size={13} />
            {kicker}
          </p>
        )}
        {back && (
          <Link
            href={back.href}
            className="mb-1 flex min-h-11 w-fit items-center gap-2 text-sm font-bold text-berry"
          >
            <Icon name="back" size={18} />
            {back.label}
          </Link>
        )}
        <h1
          // Recibe el foco al cambiar de pantalla: ver `AppShell`.
          tabIndex={-1}
          className="outline-none font-display text-[36px] leading-tight font-semibold tracking-[-0.055em] break-words text-plum-deep sm:text-[47px]"
        >
          {title}
        </h1>
        <p className="mt-1 text-sm break-words text-subtle sm:text-base">{description}</p>
        {children}
      </div>
      {actions}
    </div>
  );
}
