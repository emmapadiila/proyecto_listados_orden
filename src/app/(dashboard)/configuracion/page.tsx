import type { Metadata } from "next";
import { Configuracion } from "@/modules/configuracion/components/configuracion";

export const metadata: Metadata = { title: "Configuración" };

export default function Page() {
  return <Configuracion />;
}
