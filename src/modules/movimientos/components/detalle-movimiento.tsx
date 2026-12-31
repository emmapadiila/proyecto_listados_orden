"use client";

import { useRouter } from "next/navigation";
import { rutaListado } from "@/components/navigation/rutas";
import { Button } from "@/components/ui/button";
import { useCifra } from "@/hooks/use-cifra";
import { useListado, useNegocio } from "@/hooks/use-datos";
import type { Movimiento } from "@/types/cobros";
import { fechaLarga, soloHora } from "@/utils/fechas";
import { IconoMovimiento, montoConSigno, TIPOS_MOVIMIENTO } from "./lista-movimientos";

export function DetalleMovimiento({ movimiento }: { movimiento: Movimiento }) {
  const { esAdmin } = useNegocio();
  const { abrir } = useCifra();
  const router = useRouter();
  const { id: movimientoId, tipo, titulo, fecha, listadoId, registroId } = movimiento;
  const { data: listado } = useListado(listadoId);

  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-3">
        <IconoMovimiento tipo={tipo} />
        <div className="min-w-0">
          <p className="font-bold break-words">{titulo}</p>
          <p className="text-sm text-subtle">{TIPOS_MOVIMIENTO[tipo].label}</p>
        </div>
      </div>
      <div className="rounded-xl bg-canvas p-4">
        <p className="text-sm text-subtle">Monto del movimiento</p>
        <p className="text-2xl font-extrabold break-words">{montoConSigno(movimiento)}</p>
      </div>
      {listadoId && registroId && (
        <Button
          icon="folder"
          onClick={() => {
            router.push(rutaListado(listadoId));
            abrir({ tipo: "registro", registroId });
          }}
        >
          {listado?.nombre ?? "Abrir listado"}
        </Button>
      )}
      <p className="text-sm text-subtle first-letter:uppercase">
        {fechaLarga(fecha)} · {soloHora(fecha)}
      </p>
      {!registroId && esAdmin && (
        <Button
          icon="close"
          onClick={() => abrir({ tipo: "anular", que: "movimiento", id: movimientoId })}
        >
          Anular movimiento
        </Button>
      )}
    </div>
  );
}
