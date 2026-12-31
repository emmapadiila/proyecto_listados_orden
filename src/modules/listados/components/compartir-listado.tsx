"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { EnviarMensaje } from "@/components/shared/enviar-mensaje";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorLectura, EsqueletoFilas } from "@/components/ui/lista-progresiva";
import { api } from "@/config/api";
import type { ListadoConResumen } from "@/types/api";
import { mensajeListado } from "@/utils/mensajes";
import { reunirPaginas } from "@/utils/paginas";

const ALCANCES = [
  { soloDeudores: false, label: "Todas las personas" },
  { soloDeudores: true, label: "Solo quienes deben" },
];

/** Prepara el listado como texto para WhatsApp. */
export function CompartirListado({ listado }: { listado: ListadoConResumen }) {
  const [soloDeudores, setSoloDeudores] = useState(false);
  const { data, error, refetch } = useQuery({
    queryKey: ["registros", listado.id, "todas", soloDeudores],
    queryFn: () =>
      reunirPaginas((pagina) =>
        api.listarRegistros(listado.id, { ...pagina, estado: soloDeudores ? "deben" : undefined }),
      ),
    staleTime: 0,
  });
  const hay = data?.some(({ total }) => total > 0);

  return (
    <div className="grid gap-3">
      <div role="group" aria-label="A quién incluir" className="grid grid-cols-2 gap-2">
        {ALCANCES.map((alcance) => (
          <Button
            key={alcance.label}
            aria-pressed={soloDeudores === alcance.soloDeudores}
            onClick={() => setSoloDeudores(alcance.soloDeudores)}
          >
            {alcance.label}
          </Button>
        ))}
      </div>
      {error && !data ? (
        <ErrorLectura error={error} onReintentar={() => void refetch()} />
      ) : !data ? (
        <EsqueletoFilas filas={4} />
      ) : hay ? (
        <EnviarMensaje
          key={String(soloDeudores)}
          inicial={mensajeListado(listado.nombre, data, soloDeudores)}
        />
      ) : (
        <EmptyState
          icon={soloDeudores ? "check" : "people"}
          title={soloDeudores ? "Nadie debe en este listado" : "Aún no hay compras"}
          description={
            soloDeudores
              ? "Todas las personas están al día."
              : "Agrega personas con sus compras para compartir el listado."
          }
        />
      )}
    </div>
  );
}
