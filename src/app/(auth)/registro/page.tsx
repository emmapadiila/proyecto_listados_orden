import type { Metadata } from "next";
import { FormRegistro } from "@/modules/sesion/components/form-cuenta";

export const metadata: Metadata = { title: "Crear una cuenta" };

export default function Page() {
  return <FormRegistro />;
}
