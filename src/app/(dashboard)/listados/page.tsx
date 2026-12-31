import type { Metadata } from "next";
import { DirectorioListados } from "@/modules/listados/components/directorio-listados";

export const metadata: Metadata = { title: "Mis listados" };

export default function Page() {
  return <DirectorioListados />;
}
