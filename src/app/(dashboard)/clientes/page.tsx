import type { Metadata } from "next";
import { DirectorioClientes } from "@/modules/clientes/components/directorio-clientes";

export const metadata: Metadata = { title: "Personas" };

export default function Page() {
  return <DirectorioClientes />;
}
