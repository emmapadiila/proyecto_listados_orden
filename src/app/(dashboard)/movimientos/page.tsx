import type { Metadata } from "next";
import { Movimientos } from "@/modules/movimientos/components/movimientos";

export const metadata: Metadata = { title: "Movimientos" };

export default function Page() {
  return <Movimientos />;
}
