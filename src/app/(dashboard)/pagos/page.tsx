import type { Metadata } from "next";
import { HistorialPagos } from "@/modules/pagos/components/historial-pagos";

export const metadata: Metadata = { title: "Historial de pagos" };

export default function Page() {
  return <HistorialPagos />;
}
