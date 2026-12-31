import type { Metadata } from "next";
import { Panel } from "@/modules/movimientos/components/panel";

export const metadata: Metadata = { title: "Panel financiero" };

export default function Page() {
  return <Panel />;
}
