import type { Metadata } from "next";
import { Auditoria } from "@/modules/auditoria/components/auditoria";

export const metadata: Metadata = { title: "Auditoría" };

export default function Page() {
  return <Auditoria />;
}
