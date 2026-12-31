import type { ComponentProps } from "react";

export function Card({ className = "", ...props }: ComponentProps<"section">) {
  return (
    <section
      className={`min-w-0 rounded-[24px] border border-line bg-paper shadow-card ${className}`}
      {...props}
    />
  );
}

export function CardTitle({ title, description }: { title: string; description?: string }) {
  return (
    <div>
      <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
      {description && <p className="mt-1 text-sm text-subtle">{description}</p>}
    </div>
  );
}
