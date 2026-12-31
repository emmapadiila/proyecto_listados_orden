"use client";

import { FormError, Formulario } from "@/components/ui/formulario";
import { useState } from "react";
import { SubmitButton } from "@/components/ui/button";
import { Field, Input, MoneyInput } from "@/components/ui/fields";
import { api } from "@/config/api";
import { useCifra } from "@/hooks/use-cifra";
import { useNegocio } from "@/hooks/use-datos";
import { useEnvio } from "@/hooks/use-envio";
import { interpretarCop } from "@/utils/dinero";
import { LARGO } from "@/validations/comunes";
import { revisar } from "@/validations/revisar";
import { datosMovimiento } from "../validations/esquemas";

export function FormMovimiento({
  tipo,
  onGuardado,
}: {
  tipo: "gasto" | "abono";
  onGuardado: () => void;
}) {
  const { negocio } = useNegocio();
  const { ejecutar } = useCifra();
  const { error, setError, pendiente, enviar } = useEnvio();
  const [valor, setValor] = useState("");
  const [titulo, setTitulo] = useState("");
  const esGasto = tipo === "gasto";

  return (
    <Formulario
      error={error}
      className="grid gap-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        const revision = revisar(datosMovimiento, { tipo, monto: interpretarCop(valor), titulo });
        if (!revision.ok) return setError(revision);
        void enviar(() =>
          ejecutar(() => api.registrarMovimiento(revision.datos), {
            mensaje: esGasto ? "Gasto registrado." : "Ingreso registrado.",
            cambio: "movimiento",
            alTerminar: onGuardado,
          }),
        );
      }}
    >
      <Field label={`Monto (${negocio.moneda})`}>
        <MoneyInput
          name="monto"
          data-initial
          required
          value={valor}
          onValue={setValor}
          placeholder="$0"
          className="min-h-14 bg-canvas px-4 text-2xl font-extrabold"
        />
      </Field>
      <Field label="Concepto">
        <Input
          name="titulo"
          required
          maxLength={LARGO.concepto}
          value={titulo}
          onChange={(evento) => setTitulo(evento.target.value)}
          placeholder={esGasto ? "Ej. Gasolina de los domicilios" : "Ej. Venta de mostrador"}
        />
      </Field>
      <FormError error={error} />
      <SubmitButton pending={pendiente}>
        {esGasto ? "Guardar gasto" : "Guardar ingreso"}
      </SubmitButton>
    </Formulario>
  );
}
