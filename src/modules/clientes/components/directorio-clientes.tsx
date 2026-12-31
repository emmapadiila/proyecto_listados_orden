"use client";

import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchField } from "@/components/ui/fields";
import { FilterChips } from "@/components/ui/filter-chips";
import { ListaProgresiva } from "@/components/ui/lista-progresiva";
import { PageHeader } from "@/components/ui/page-header";
import { useCifra } from "@/hooks/use-cifra";
import { useClientes } from "@/hooks/use-datos";
import { useBusqueda, useFiltros } from "@/hooks/use-filtros";
import { formatoCop } from "@/utils/dinero";
import { opcion, texto } from "@/utils/filtros-url";
import { plural } from "@/utils/texto";
import { ListaPersonas } from "./lista-personas";

const FILTROS = [
  { value: "todas", label: "Todas" },
  { value: "si", label: "Con saldo" },
  { value: "no", label: "Al día" },
] as const;

const CAMPOS = {
  buscar: texto,
  saldo: opcion("todas", { todas: "todas", si: "pendiente", no: "al-dia" }),
};

export function DirectorioClientes() {
  const { abrir } = useCifra();
  const { filtros, cambiar, paginaUrl } = useFiltros(CAMPOS);
  const { buscar: q, saldo: filtro } = filtros;
  const [busqueda, setBusqueda] = useBusqueda(q, cambiar);
  const consulta = useClientes({
    q: q || undefined,
    conDeuda: filtro === "todas" ? undefined : filtro,
    orden: "deuda",
  });

  return (
    <>
      <PageHeader
        back={{ href: "/perfil", label: "Tu espacio" }}
        title="Personas"
        description="Lo que debe y ha pagado cada persona, sumando todos sus listados."
      />
      <Card className="overflow-hidden">
        <div className="grid gap-3 border-b border-line p-3 sm:p-4">
          <SearchField
            value={busqueda}
            onValue={setBusqueda}
            label="Buscar personas en todos los listados"
            placeholder="Buscar en todos los listados"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <FilterChips
              label="Filtrar personas"
              options={FILTROS}
              value={filtro}
              onChange={(saldo) => cambiar({ saldo })}
            />
            <p className="text-sm text-subtle">
              {plural(consulta.total, "persona")} · Deben{" "}
              <strong>{formatoCop(consulta.ultima?.debe ?? 0)}</strong>
            </p>
          </div>
        </div>
        <ListaProgresiva
          consulta={consulta}
          paginaUrl={paginaUrl}
          vacio={
            q || filtro !== "todas" ? (
              <EmptyState
                icon="people"
                title="No hay coincidencias"
                description="Cambia el filtro o prueba otro nombre."
              />
            ) : (
              <EmptyState
                icon="people"
                title="Aún no hay personas"
                description="Aparecerán aquí cuando las agregues a un listado."
              />
            )
          }
        >
          <ListaPersonas
            filas={consulta.filas}
            onAbrir={(personaId) => abrir({ tipo: "perfil", personaId })}
          />
        </ListaProgresiva>
      </Card>
    </>
  );
}
