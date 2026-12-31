import type { Metadata } from "next";
import { DirectorioListados } from "@/modules/listados/components/directorio-listados";

export const metadata: Metadata = { title: "Préstamos" };

export default function Page() {
  return <DirectorioListados clase="prestamo" />;
}
