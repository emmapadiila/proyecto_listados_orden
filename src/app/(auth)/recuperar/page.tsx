import type { Metadata } from "next";
import { FormRecuperar } from "@/modules/sesion/components/form-cuenta";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function Page() {
  return <FormRecuperar />;
}
