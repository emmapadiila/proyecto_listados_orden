"use client";

import { useState } from "react";
import { SearchField } from "@/components/ui/fields";
import { ErrorLectura, EsqueletoFilas } from "@/components/ui/lista-progresiva";
import { useCifra } from "@/hooks/use-cifra";
import { useClientes, useMovimientos, useRetardado } from "@/hooks/use-datos";
import { ListaMovimientos } from "@/modules/movimientos/components/lista-movimientos";
import { ListaPersonas } from "./lista-personas";

const MAXIMO = 20;

/** Busca personas, listados y movimientos en todo el negocio. */
export function Buscador({ consultaInicial = "" }: { consultaInicial?: string }) {
  const [texto, setTexto] = useState(consultaInicial);
  const q = useRetardado(texto.trim());
  const consulta = useMovimientos({ q: q || undefined, porPagina: q ? MAXIMO : 5 });

  return (
    <>
      <SearchField
        data-initial
        value={texto}
        onValue={setTexto}
        label="Buscar persona, concepto o monto"
        placeholder="Ej. Carlos, Pollos o 50.000"
      />
      <div className="-mx-2 mt-3 grid h-[56dvh] content-start gap-3 overflow-auto px-2">
        {q && <Personas q={q} />}
        <section className="grid gap-1">
          <h3 className="text-sm font-extrabold">
            {q ? "Movimientos coincidentes" : "Movimientos recientes"}
          </h3>
          {consulta.data ? (
            <ListaMovimientos movimientos={consulta.filas} />
          ) : consulta.error ? (
            <ErrorLectura error={consulta.error} onReintentar={() => void consulta.refetch()} />
          ) : (
            <EsqueletoFilas filas={4} />
          )}
        </section>
      </div>
    </>
  );
}

function Personas({ q }: { q: string }) {
  const { abrir } = useCifra();
  const { filas } = useClientes({ q, porPagina: MAXIMO });
  if (!filas.length) return null;
  return (
    <section className="grid gap-1 border-b border-line pb-3">
      <h3 className="text-sm font-extrabold">Personas en todos los listados</h3>
      <ListaPersonas
        filas={filas}
        onAbrir={(personaId) => abrir({ tipo: "perfil", personaId, consulta: q })}
      />
    </section>
  );
}
