import type { Metadata } from "next";
import { Reportes } from "@/modules/movimientos/components/reportes";

export const metadata: Metadata = { title: "Reportes" };

export default function Page() {
  return <Reportes />;
}
