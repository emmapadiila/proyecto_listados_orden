"use client";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { ErrorLectura, EsqueletoFilas, ListaProgresiva } from "@/components/ui/lista-progresiva";
import { PageHeader } from "@/components/ui/page-header";
import { StatCards } from "@/components/ui/stat-cards";
import { useCifra } from "@/hooks/use-cifra";
import { useCobradores, useNegocio, useResumen, useTraslados } from "@/hooks/use-datos";
import type { ResumenNegocio } from "@/types/api";
import { formatoCop } from "@/utils/dinero";
import { fechaHora } from "@/utils/fechas";
import { estaActivo, nombreResponsable } from "@/utils/saldos";
import { plural } from "@/utils/texto";

const sumar = (
  resumen: ResumenNegocio | undefined,
  campo: "sinEntregar" | "porConfirmar" | "confirmado",
) => (resumen ? formatoCop(resumen.venta[campo] + resumen.prestamo[campo]) : "…");

/** Quién tiene el dinero cobrado y qué falta por confirmar. */
export function ControlEntregas() {
  const { negocio, activo, esAdmin } = useNegocio();
  const { abrir } = useCifra();
  const { data: resumen } = useResumen();
  const cobradores = useCobradores();
  const traslados = useTraslados();
  const total = (campo: "sinEntregar" | "porConfirmar" | "confirmado") => sumar(resumen, campo);

  const visibles = negocio.responsables
    .map((responsable) => ({
      responsable,
      recibido: 0,
      sinEntregar: 0,
      porConfirmar: 0,
      ...cobradores.data?.find(({ responsableId }) => responsableId === responsable.id),
    }))
    .filter(({ responsable, recibido }) => estaActivo(responsable) || recibido > 0);

  return (
    <>
      <PageHeader
        back={{ href: "/perfil", label: "Tu espacio" }}
        title="Entregas de dinero"
        description="Mira quién recibió cada cobro y confirma cuando el dinero llegue."
      />
      <StatCards
        stats={[
          { label: "Con los cobradores", value: total("sinEntregar"), icon: "wallet" },
          { label: "Por confirmar", value: total("porConfirmar"), icon: "box" },
          { label: "Confirmado", value: total("confirmado"), icon: "check" },
        ]}
      />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <CardTitle title="Quién tiene el dinero" description="Según quién recibió cada pago" />
          {cobradores.error && !cobradores.data ? (
            <ErrorLectura error={cobradores.error} onReintentar={() => void cobradores.refetch()} />
          ) : !cobradores.data ? (
            <EsqueletoFilas filas={3} />
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {visibles.map(({ responsable, recibido, sinEntregar, porConfirmar }) => {
                const puede = esAdmin
                  ? sinEntregar + porConfirmar > 0
                  : responsable.id === activo.id && sinEntregar > 0;
                return (
                  <li key={responsable.id} className="grid gap-2 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar
                        name={responsable.nombre}
                        className={`size-10 rounded-xl text-sm ${responsable.rol === "Administrador" ? "bg-rosewash text-berry" : "bg-vanilla text-plum"}`}
                      />
                      <span className="min-w-0 flex-1">
                        <strong className="block text-sm break-words">{responsable.nombre}</strong>
                        <span className="text-sm text-subtle">
                          {responsable.rol} · Recibió {formatoCop(recibido)}
                        </span>
                      </span>
                      {sinEntregar + porConfirmar === 0 && <Badge>Al día</Badge>}
                    </div>
                    {sinEntregar + porConfirmar > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {sinEntregar > 0 && (
                          <Badge tone="transit">Sin entregar {formatoCop(sinEntregar)}</Badge>
                        )}
                        {porConfirmar > 0 && (
                          <Badge tone="warn">Por confirmar {formatoCop(porConfirmar)}</Badge>
                        )}
                        {puede && (
                          <Button
                            icon="box"
                            className="ml-auto"
                            aria-label={`${esAdmin ? "Gestionar" : "Entregar"} el dinero de ${responsable.nombre}`}
                            onClick={() => abrir({ tipo: "entrega", cobradorId: responsable.id })}
                          >
                            {esAdmin ? "Gestionar" : "Entregar"}
                          </Button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card className="p-4 sm:p-5">
          <CardTitle title="Historial de entregas" description="Entregas y confirmaciones" />
          <ListaProgresiva
            consulta={traslados}
            vacio={
              <EmptyState
                icon="box"
                title="Aún no hay entregas"
                description="Aparecerán cuando un cobrador entregue dinero."
              />
            }
          >
            <ul className="mt-2 divide-y divide-line">
              {traslados.filas.map(({ id, fecha, autorId, monto, pagos, confirmada, anulable }) => (
                <li key={id} className="flex items-center gap-3 py-3">
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-xl ${confirmada ? "bg-ok-soft text-ok" : "bg-transit-soft text-transit"}`}
                  >
                    <Icon name={confirmada ? "check" : "box"} size={19} />
                  </span>
                  <span className="min-w-0 flex-1 text-sm text-subtle">
                    <strong className="block text-ink">
                      {monto < 0
                        ? "Ajuste de recepción"
                        : confirmada
                          ? "Recepción confirmada"
                          : "Entrega reportada"}
                    </strong>
                    <span className="block break-words">
                      {nombreResponsable(negocio, autorId)} · {plural(pagos, "pago")}
                    </span>
                    <span className="block">{fechaHora(fecha)}</span>
                  </span>
                  <strong className="shrink-0 text-sm">{formatoCop(monto)}</strong>
                  {esAdmin && anulable && (
                    <IconButton
                      icon="close"
                      label={`Anular la entrega de ${formatoCop(monto)}`}
                      onClick={() => abrir({ tipo: "anular", que: "entrega", id })}
                    />
                  )}
                </li>
              ))}
            </ul>
          </ListaProgresiva>
        </Card>
      </div>
    </>
  );
}
