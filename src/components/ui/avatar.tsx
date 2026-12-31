import { iniciales } from "@/utils/texto";

export function Avatar({
  name,
  className = "size-10 rounded-full text-sm bg-rosewash text-berry",
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center font-extrabold ${className}`}
    >
      {iniciales(name)}
    </span>
  );
}
