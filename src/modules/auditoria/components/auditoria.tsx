"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterChips } from "@/components/ui/filter-chips";
import { ListaProgresiva } from "@/components/ui/lista-progresiva";
import { PageHeader } from "@/components/ui/page-header";
import { useAuditoria, useNegocio } from "@/hooks/use-datos";
import { SECCIONES_AUDITORIA, type SeccionAuditoria } from "@/types/api";
import { fechaHora } from "@/utils/fechas";

type Seccion = SeccionAuditoria | "todo";

const SECCIONES: { value: Seccion; label: string }[] = [
  { value: "todo", label: "Todo" },
  ...(Object.keys(SECCIONES_AUDITORIA) as SeccionAuditoria[]).map((value) => ({
    value,
    label: SECCIONES_AUDITORIA[value],
  })),
];

const VOLVER = { href: "/perfil", label: "Tu espacio" };

export function Auditoria() {
  const { esAdmin } = useNegocio();
  return esAdmin ? (
    <Historial />
  ) : (
    <PageHeader
      back={VOLVER}
      title="Auditoría"
      description="Solo un administrador puede consultar el historial de cambios."
    />
  );
}

/** Quién hizo cada cambio. Es de solo lectura: ninguna entrada se puede borrar. */
function Historial() {
  const { negocio } = useNegocio();
  const [seccion, setSeccion] = useState<Seccion>("todo");
  const [responsableId, setResponsableId] = useState("");
  const consulta = useAuditoria({
    seccion: seccion === "todo" ? undefined : seccion,
    responsableId: responsableId || undefined,
  });

  return (
    <>
      <PageHeader
        back={VOLVER}
        title="Auditoría"
        description="Quién hizo cada cambio y cuándo. Este historial no se puede modificar."
      />
      <Card className="overflow-hidden">
        <div className="grid gap-3 border-b border-line p-3 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-center sm:p-4">
          <FilterChips
            label="Tipo de cambio"
            options={SECCIONES}
            value={seccion}
            onChange={setSeccion}
            deslizable
          />
          <Select
            aria-label="Quién hizo el cambio"
            className="text-sm"
            value={responsableId}
            onChange={(evento) => setResponsableId(evento.target.value)}
          >
            <option value="">Todas las personas</option>
            {negocio.responsables.map(({ id, nombre }) => (
              <option key={id} value={id}>
                {nombre}
              </option>
            ))}
          </Select>
        </div>
        <ListaProgresiva
          consulta={consulta}
          vacio={
            <EmptyState
              icon="shield"
              title="No hay cambios que mostrar"
              description="Prueba con otro tipo de cambio u otra persona."
            />
          }
        >
          <ul className="divide-y divide-line">
            {consulta.filas.map(({ id, fecha, autor, titulo, detalle }) => (
              <li key={id} className="grid gap-0.5 px-4 py-3 text-sm">
                <strong className="break-words">{titulo}</strong>
                {detalle && <span className="break-words">{detalle}</span>}
                <span className="break-words text-subtle">
                  {fechaHora(fecha)} · {autor ?? "Sistema"}
                </span>
              </li>
            ))}
          </ul>
        </ListaProgresiva>
      </Card>
    </>
  );
}
