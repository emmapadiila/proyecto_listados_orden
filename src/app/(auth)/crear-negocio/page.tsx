import type { Metadata } from "next";
import { FormNegocio } from "@/modules/sesion/components/form-cuenta";

export const metadata: Metadata = { title: "Crear negocio" };

export default function Page() {
  return <FormNegocio />;
}
