import Link from "next/link";
import { Icon } from "@/components/ui/icon";

export function Brand() {
  return (
    <Link
      href="/listados"
      aria-label="Cifra, ir a mis listados"
      className="flex items-center gap-2.5 rounded-xl"
    >
      <span className="grid size-9 place-items-center rounded-[12px] bg-linear-to-br from-berry to-plum-deep text-butter shadow-card">
        <Icon name="brand" size={23} />
      </span>
      <span className="font-display text-[30px] leading-none font-semibold tracking-[-0.065em] text-plum-deep">
        cifra<span className="text-berry">.</span>
      </span>
    </Link>
  );
}
