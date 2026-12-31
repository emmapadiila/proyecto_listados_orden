"use client";

import { Card, CardTitle } from "@/components/ui/card";
import { ErrorLectura } from "@/components/ui/lista-progresiva";
import { PageHeader } from "@/components/ui/page-header";
import { useCaja } from "@/hooks/use-datos";
import { useFiltros } from "@/hooks/use-filtros";
import { formatoCop } from "@/utils/dinero";
import { deDia, diaColombia, fechaCorta, sumarDias } from "@/utils/fechas";
import { opcion } from "@/utils/filtros-url";
import { totalizar } from "@/utils/movimientos";
import { Graficos } from "./graficos";

const CAMPOS = { dias: opcion("7", { "7": "7", "30": "30" }) };

export function Reportes() {
  const { filtros, cambiar } = useFiltros(CAMPOS);
  const dias = Number(filtros.dias);
  const { data: caja, error, refetch } = useCaja(dias);
  const { ingresos, gasto, neto } = totalizar(caja?.dias ?? []);
  const hoy = diaColombia();

  return (
    <>
      <PageHeader title="Reportes" description="Entiende cómo se mueve el dinero de tu negocio." />
      {error && !caja ? (
        <Card>
          <ErrorLectura error={error} onReintentar={() => void refetch()} />
        </Card>
      ) : (
        <>
          <Graficos
            caja={caja?.dias ?? []}
            dias={dias}
            onDias={(nuevo) => cambiar({ dias: nuevo === 30 ? "30" : "7" })}
          />
          <Card className="p-4 sm:p-6">
            <CardTitle
              title="Balance del período"
              description={`Desde el ${fechaCorta(deDia(sumarDias(hoy, 1 - dias)))} hasta el ${fechaCorta(deDia(hoy))}`}
            />
            <dl className="mt-4 grid gap-3 sm:grid-cols-3">
              {(
                [
                  ["Ingresos", ingresos],
                  ["Egresos", gasto],
                  ["Flujo neto", neto],
                ] as const
              ).map(([etiqueta, monto]) => (
                <div key={etiqueta} className="rounded-xl bg-canvas p-4">
                  <dt className="text-sm text-subtle">{etiqueta}</dt>
                  <dd className="text-xl font-extrabold break-words">
                    {caja ? formatoCop(monto) : "…"}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </>
      )}
    </>
  );
}
