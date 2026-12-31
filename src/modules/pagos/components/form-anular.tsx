"use client";

import { FormError, Formulario } from "@/components/ui/formulario";
import { useState } from "react";
import { Button, SubmitButton } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/fields";
import { api } from "@/config/api";
import { useCifra } from "@/hooks/use-cifra";
import { useEnvio } from "@/hooks/use-envio";
import type { Cambio, FilaCambiada } from "@/hooks/cache";
import type { Anulable } from "@/types/api";
import { LARGO, motivo as esquemaMotivo } from "@/validations/comunes";
import { revisar } from "@/validations/revisar";

const TEXTOS: Record<Anulable, { explicacion: string; aviso: string; cambio: Cambio }> = {
  pago: {
    cambio: "pago",
    explicacion: "El pago dejará de contar y la persona volverá a deber ese dinero.",
    aviso: "Pago anulado.",
  },
  entrega: {
    cambio: "entrega",
    explicacion: "El dinero volverá a aparecer en manos del cobrador, pendiente de entregar.",
    aviso: "Entrega anulada.",
  },
  movimiento: {
    cambio: "movimiento",
    explicacion: "El movimiento dejará de contar en el saldo y en los reportes.",
    aviso: "Movimiento anulado.",
  },
};

export function FormAnular({
  que,
  id,
  fila,
  onGuardado,
}: {
  que: Anulable;
  id: string;
  /** Persona a la que pertenece el pago. */
  fila?: FilaCambiada;
  onGuardado: () => void;
}) {
  const { ejecutar, cerrar } = useCifra();
  const { error, setError, pendiente, enviar } = useEnvio();
  const [motivo, setMotivo] = useState("");
  const { explicacion, aviso, cambio } = TEXTOS[que];
  return (
    <Formulario
      error={error}
      className="grid gap-3"
      onSubmit={(evento) => {
        evento.preventDefault();
        const revision = revisar(esquemaMotivo, { motivo });
        if (!revision.ok) return setError(revision);
        void enviar(() =>
          ejecutar(() => api.anular(que, id, revision.datos.motivo), {
            mensaje: aviso,
            cambio,
            fila: fila && (() => fila),
            alTerminar: onGuardado,
          }),
        );
      }}
    >
      <p className="text-sm text-subtle">{explicacion} Esta acción no se puede deshacer.</p>
      <Field label="Motivo">
        <Input
          name="motivo"
          data-initial
          required
          maxLength={LARGO.motivo}
          value={motivo}
          onChange={(evento) => setMotivo(evento.target.value)}
          placeholder="Ej. Se registró dos veces"
        />
      </Field>
      <FormError error={error} />
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={cerrar}>Cancelar</Button>
        <SubmitButton pending={pendiente}>Anular</SubmitButton>
      </div>
    </Formulario>
  );
}
