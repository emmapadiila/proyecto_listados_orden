"use client";

import { Badge, type Tono } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchField, Select } from "@/components/ui/fields";
import { FilterChips } from "@/components/ui/filter-chips";
import { Icon } from "@/components/ui/icon";
import { ListaProgresiva } from "@/components/ui/lista-progresiva";
import { PageHeader } from "@/components/ui/page-header";
import { useCifra } from "@/hooks/use-cifra";
import { useNegocio, usePagos } from "@/hooks/use-datos";
import { useBusqueda, useFiltros } from "@/hooks/use-filtros";
import type { FilaPago } from "@/types/api";
import { formatoCop } from "@/utils/dinero";
import { fechaHora } from "@/utils/fechas";
import { idConocido, opcion, texto } from "@/utils/filtros-url";
import { plural } from "@/utils/texto";

const CAMPOS = {
  buscar: texto,
  tipo: opcion("todos", { todos: "todos", completo: "completos", abono: "abonos" }),
  metodo: texto,
  recibio: texto,
};

const TIPOS = [
  { value: "todos", label: "Todos" },
  { value: "completo", label: "Pagos completos" },
  { value: "abono", label: "Abonos" },
] as const;

function estadoPago({ montoNeto, confirmado, sinEntregar }: FilaPago): [Tono, string] {
  if (confirmado === montoNeto) return ["ok", "Confirmado"];
  return ["transit", sinEntregar > 0 ? "Sin entregar" : "Por confirmar"];
}

export function HistorialPagos() {
  const { negocio } = useNegocio();
  const { abrir } = useCifra();
  const { filtros, cambiar, paginaUrl } = useFiltros(CAMPOS);
  const { buscar: q, tipo } = filtros;
  const metodoId = idConocido(negocio.metodos, filtros.metodo);
  const receptorId = idConocido(negocio.responsables, filtros.recibio);
  const [busqueda, setBusqueda] = useBusqueda(q, cambiar);
  const consulta = usePagos({
    q: q || undefined,
    tipo: tipo === "todos" ? undefined : tipo,
    metodoId: metodoId || undefined,
    receptorId: receptorId || undefined,
  });

  return (
    <>
      <PageHeader
        back={{ href: "/perfil", label: "Tu espacio" }}
        title="Historial de pagos"
        description="Cada pago y abono, quién lo recibió y dónde está el dinero."
      />
      <Card className="overflow-hidden">
        <div className="grid gap-3 border-b border-line p-3 sm:p-4">
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1fr)_190px_210px]">
            <div className="col-span-2 lg:col-span-1">
              <SearchField
                value={busqueda}
                onValue={setBusqueda}
                label="Buscar pagos por persona o listado"
                placeholder="Buscar persona o listado"
              />
            </div>
            <Select
              aria-label="Método de pago"
              className="text-sm"
              value={metodoId}
              onChange={(evento) => cambiar({ metodo: evento.target.value })}
            >
              <option value="">Todos los métodos</option>
              {negocio.metodos.map(({ id, nombre }) => (
                <option key={id} value={id}>
                  {nombre}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Quién recibió el dinero"
              className="text-sm"
              value={receptorId}
              onChange={(evento) => cambiar({ recibio: evento.target.value })}
            >
              <option value="">Recibió: todos</option>
              {negocio.responsables.map(({ id, nombre }) => (
                <option key={id} value={id}>
                  {nombre}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <FilterChips
              label="Tipo de pago"
              options={TIPOS}
              value={tipo}
              onChange={(nuevo) => cambiar({ tipo: nuevo })}
            />
            <p className="text-sm text-subtle">
              {plural(consulta.total, "pago")} ·{" "}
              <strong>{formatoCop(consulta.ultima?.monto ?? 0)}</strong>
            </p>
          </div>
        </div>
        <ListaProgresiva
          consulta={consulta}
          paginaUrl={paginaUrl}
          vacio={
            <EmptyState
              icon="history"
              title="No hay pagos que mostrar"
              description="Cambia los filtros o registra un pago desde un listado."
            />
          }
        >
          <ul className="divide-y divide-line">
            {consulta.filas.map((pago) => {
              const [tono, estado] = estadoPago(pago);
              return (
                <li key={pago.pagoId}>
                  <button
                    type="button"
                    onClick={() => abrir({ tipo: "registro", registroId: pago.registroId })}
                    className="flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-rosewash/45 sm:px-4"
                  >
                    <span
                      className={`grid size-10 shrink-0 place-items-center rounded-xl ${pago.tipo === "abono" ? "bg-[#f4e8f3] text-plum" : "bg-rosewash text-berry"}`}
                    >
                      <Icon name={pago.tipo === "abono" ? "coins" : "check"} size={19} />
                    </span>
                    <span className="min-w-0 flex-1 text-sm text-subtle">
                      <strong className="block break-words text-ink">{pago.cliente}</strong>
                      <span className="block break-words">
                        {pago.listado} · {pago.metodo}
                      </span>
                      <span className="block break-words">
                        {fechaHora(pago.fecha)} · Recibió {pago.receptor}
                      </span>
                    </span>
                    <span className="grid shrink-0 justify-items-end gap-1 text-right">
                      <strong className="text-sm text-berry">{formatoCop(pago.montoNeto)}</strong>
                      <Badge tone={tono}>{estado}</Badge>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </ListaProgresiva>
      </Card>
    </>
  );
}
