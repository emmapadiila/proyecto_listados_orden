import type { Metadata } from "next";
import { ControlEntregas } from "@/modules/entregas/components/control-entregas";

export const metadata: Metadata = { title: "Entregas de dinero" };

export default function Page() {
  return <ControlEntregas />;
}
