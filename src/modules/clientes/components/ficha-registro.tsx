"use client";

import { Notice } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { NombreIcono } from "@/components/ui/icon";
import { useCobros } from "@/hooks/cobros";
import { useCifra, type VistaRegistro } from "@/hooks/use-cifra";
import { useEspacio } from "@/hooks/use-datos";
import { CobrosFallidos } from "@/modules/pagos/components/cobros-fallidos";
import type { Registro } from "@/types/cobros";
import { saldoConCobros } from "@/utils/cobros";
import { formatoCop } from "@/utils/dinero";
import { fechaDia } from "@/utils/fechas";
import { medidaProducto } from "@/utils/peso";
import { estaVencido, partidasDisponibles, resumir } from "@/utils/saldos";

/** Resumen de una persona en un listado y acciones disponibles. */
export function FichaRegistro({ registro }: { registro: Registro }) {
  const { espacio, dinero } = useEspacio();
  const { abrir } = useCifra();
  const cobros = useCobros();
  const { total, sinEntregar, porConfirmar, confirmado, ...leido } = resumir([registro], dinero);
  const debe = saldoConCobros(cobros, registro.id, leido.debe);
  const pagado = total - debe;
  const guardando = cobros.some(
    (cobro) => cobro.registroId === registro.id && cobro.estado === "guardando",
  );
  const archivado = Boolean(
    espacio.listados.find(({ id }) => id === registro.listadoId)?.archivadoEn,
  );
  const hayDinero = (["confirmar", "entregar"] as const).some(
    (accion) => partidasDisponibles(espacio, [registro.id], accion).length > 0,
  );
  const acciones: { vista: VistaRegistro; icon: NombreIcono; label: string }[] = [
    { vista: "completo", icon: "check", label: "Pagó completo" },
    { vista: "abono", icon: "coins", label: "Registrar abono" },
    { vista: "historial", icon: "history", label: "Ver historial" },
    { vista: "editar", icon: "edit", label: "Editar información" },
  ];

  return (
    <div className="grid gap-3">
      <dl className="grid grid-cols-3 gap-2 rounded-xl bg-canvas p-3 text-sm">
        {(
          [
            ["Total", total],
            ["Pagó", pagado],
            ["Debe", debe],
          ] as const
        ).map(([etiqueta, monto]) => (
          <div key={etiqueta} className="min-w-0">
            <dt className="text-subtle">{etiqueta}</dt>
            <dd className="font-extrabold break-words">{formatoCop(monto)}</dd>
          </div>
        ))}
      </dl>
      {guardando && (
        <Notice tone="neutral" role="status">
          Guardando el pago…
        </Notice>
      )}
      <CobrosFallidos registroId={registro.id} />
      {!registro.productos.length && (
        <p className="rounded-xl border border-line p-3 text-sm text-subtle">
          Aún no tiene compras. Toca «Editar información» para anotarlas.
        </p>
      )}
      <ul className="divide-y divide-line rounded-xl border border-line px-3 text-sm empty:hidden">
        {registro.productos.map((producto) => {
          const medida = medidaProducto(producto);
          return (
            <li key={producto.id} className="flex items-baseline justify-between gap-3 py-2">
              <span className="min-w-0 break-words">
                <strong>{producto.concepto}</strong>
                {medida && <span className="text-subtle"> · {medida}</span>}
              </span>
              <strong className="shrink-0">{formatoCop(producto.monto)}</strong>
            </li>
          );
        })}
      </ul>
      {registro.fechaDevolucion && (
        <Notice tone={estaVencido(registro) ? "danger" : "neutral"}>
          {estaVencido(registro) ? "Debía devolverse el " : "Fecha de devolución: "}
          <strong>{fechaDia(registro.fechaDevolucion)}</strong>
        </Notice>
      )}
      {archivado && (
        <Notice tone="neutral">El listado está archivado: no admite pagos ni cambios.</Notice>
      )}
      {pagado > 0 && (
        <div className="grid gap-1.5">
          {sinEntregar > 0 && (
            <Notice tone="transit">
              Pendiente por entregar: <strong>{formatoCop(sinEntregar)}</strong>
            </Notice>
          )}
          {porConfirmar > 0 && (
            <Notice tone="transit">
              Entregado, por confirmar: <strong>{formatoCop(porConfirmar)}</strong>
            </Notice>
          )}
          {confirmado > 0 && (
            <Notice tone="ok">
              Recibido y confirmado: <strong>{formatoCop(confirmado)}</strong>
            </Notice>
          )}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        {acciones.map(({ vista, icon, label }) => {
          const esPago = vista === "completo" || vista === "abono";
          const bloqueada = (esPago && debe === 0) || (archivado && vista !== "historial");
          return (
            <Button
              key={vista}
              icon={icon}
              variant={vista === "completo" && !bloqueada ? "primary" : "secondary"}
              disabled={bloqueada}
              className="min-h-12"
              onClick={() => abrir({ tipo: "registro", registroId: registro.id, vista })}
            >
              {label}
            </Button>
          );
        })}
      </div>
      {debe > 0 && (
        <Button
          icon="message"
          onClick={() => abrir({ tipo: "registro", registroId: registro.id, vista: "mensaje" })}
        >
          Mensaje de cobro
        </Button>
      )}
      {hayDinero && (
        <Button
          variant="transit"
          icon="box"
          onClick={() =>
            abrir({ tipo: "entrega", registroIds: [registro.id], volverA: registro.id })
          }
        >
          Gestionar entrega o recepción
        </Button>
      )}
    </div>
  );
}
