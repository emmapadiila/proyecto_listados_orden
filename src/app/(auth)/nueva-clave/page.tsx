import type { Metadata } from "next";
import { FormNuevaClave } from "@/modules/sesion/components/form-cuenta";

export const metadata: Metadata = { title: "Nueva contraseña" };

export default function Page() {
  return <FormNuevaClave />;
}
