import type { Metadata } from "next";
import { FormIngreso } from "@/modules/sesion/components/form-cuenta";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default async function Page({ searchParams }: PageProps<"/ingresar">) {
  const { volver, error } = await searchParams;
  return (
    <FormIngreso
      volver={typeof volver === "string" ? volver : undefined}
      enlaceFallido={error === "enlace"}
    />
  );
}
