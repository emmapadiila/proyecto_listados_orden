import type { Metadata } from "next";
import { DetalleListado } from "@/modules/listados/components/detalle-listado";

export const metadata: Metadata = { title: "Detalle del listado" };

export default async function Page({ params }: { params: Promise<{ listadoId: string }> }) {
  const { listadoId } = await params;
  return <DetalleListado key={listadoId} listadoId={decodeURIComponent(listadoId)} />;
}
