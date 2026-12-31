import type { Metadata } from "next";
import { Perfil } from "@/modules/responsables/components/perfil";

export const metadata: Metadata = { title: "Tu espacio" };

export default function Page() {
  return <Perfil />;
}
