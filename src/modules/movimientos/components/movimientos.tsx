"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/fields";
import { FilterChips } from "@/components/ui/filter-chips";
import { ListaProgresiva } from "@/components/ui/lista-progresiva";
import { PageHeader } from "@/components/ui/page-header";
import { useCifra } from "@/hooks/use-cifra";
import { useMovimientos } from "@/hooks/use-datos";
import { useFiltros } from "@/hooks/use-filtros";
import type { TipoMovimiento } from "@/types/cobros";
import { opcion } from "@/utils/filtros-url";
import { plural } from "@/utils/texto";
import { ListaMovimientos, TIPOS_MOVIMIENTO, type Orden } from "./lista-movimientos";

const FILTROS: { value: TipoMovimiento | "todos"; label: string }[] = [
  { value: "todos", label: "Todos" },
  ...(Object.keys(TIPOS_MOVIMIENTO) as TipoMovimiento[]).map((value) => ({
    value,
    label: TIPOS_MOVIMIENTO[value].label,
  })),
];

const CAMPOS = {
  tipo: opcion("todos", { todos: "todos", venta: "ventas", abono: "abonos", gasto: "gastos" }),
  orden: opcion("fecha", { fecha: "fecha", monto: "monto" }),
};

export function Movimientos() {
  const { abrir } = useCifra();
  const { filtros, cambiar, paginaUrl } = useFiltros(CAMPOS);
  const { tipo: filtro, orden } = filtros;
  const ordenar = (nuevo: Orden) => cambiar({ orden: nuevo });
  const consulta = useMovimientos({ tipo: filtro === "todos" ? undefined : filtro, orden });

  return (
    <>
      <PageHeader
        title="Movimientos"
        description="Consulta y filtra las operaciones de tu negocio."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button icon="card" onClick={() => abrir({ tipo: "nuevo-movimiento", clase: "gasto" })}>
              Registrar gasto
            </Button>
            <Button
              icon="coins"
              onClick={() => abrir({ tipo: "nuevo-movimiento", clase: "abono" })}
            >
              Ingreso adicional
            </Button>
          </div>
        }
      />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 p-4 sm:px-6">
          <FilterChips
            label="Tipo de movimiento"
            options={FILTROS}
            value={filtro}
            onChange={(tipo) => cambiar({ tipo })}
          />
          <Select
            aria-label="Orden de movimientos"
            value={orden}
            onChange={(evento) => ordenar(evento.target.value as Orden)}
            className="max-w-44 text-sm lg:hidden"
          >
            <option value="fecha">Más recientes</option>
            <option value="monto">Mayor monto</option>
          </Select>
          <p className="text-sm font-medium text-subtle">{plural(consulta.total, "movimiento")}</p>
        </div>
        <ListaProgresiva
          consulta={consulta}
          paginaUrl={paginaUrl}
          vacio={<ListaMovimientos movimientos={[]} />}
        >
          <ListaMovimientos movimientos={consulta.filas} tabla={{ orden, onOrden: ordenar }} />
        </ListaProgresiva>
      </Card>
    </>
  );
}
