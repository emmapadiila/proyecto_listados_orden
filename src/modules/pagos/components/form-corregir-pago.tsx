"use client";

import { FormError, Formulario } from "@/components/ui/formulario";
import { useState } from "react";
import { Notice } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/button";
import { Field, Input, MoneyInput, Select } from "@/components/ui/fields";
import { api } from "@/config/api";
import { useCifra } from "@/hooks/use-cifra";
import { useEspacio } from "@/hooks/use-datos";
import { useEnvio } from "@/hooks/use-envio";
import type { TipoAjuste } from "@/types/api";
import type { Pago, Registro } from "@/types/cobros";
import { formatoCop, interpretarCop } from "@/utils/dinero";
import { ubicarPago } from "@/utils/saldos";
import { LARGO, montoOCero } from "@/validations/comunes";
import { revisar } from "@/validations/revisar";
import { datosAjuste } from "../validations/esquemas";
import { FormAnular } from "./form-anular";

/** Lo que aún no se confirma se anula. Lo confirmado se corrige con un ajuste. */
export function FormCorregirPago({
  pago,
  registro,
  onGuardado,
}: {
  pago: Pago;
  registro: Registro;
  onGuardado: () => void;
}) {
  const fila = { listadoId: registro.listadoId, registroId: registro.id };
  const { dinero } = useEspacio();
  const { ejecutar } = useCifra();
  const { error, setError, pendiente, enviar } = useEnvio();
  const [tipo, setTipo] = useState<TipoAjuste>("pago");
  const [valor, setValor] = useState("");
  const [motivo, setMotivo] = useState("");

  const { confirmado, sinEntregar, porConfirmar } = ubicarPago(pago, dinero);
  const resumen = (
    <p className="rounded-xl bg-canvas p-3 text-sm">
      Pago de <strong>{formatoCop(pago.monto)}</strong> · {pago.metodo}
    </p>
  );

  if (!confirmado) {
    return (
      <div className="grid gap-3">
        {resumen}
        {porConfirmar > 0 ? (
          <Notice tone="warn">
            Este dinero está en una entrega sin confirmar. Anula primero la entrega en «Entregas de
            dinero» y luego corrige el pago.
          </Notice>
        ) : (
          <FormAnular que="pago" id={pago.id} fila={fila} onGuardado={onGuardado} />
        )}
      </div>
    );
  }

  function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    const escrito = revisar(montoOCero, interpretarCop(valor));
    if (!escrito.ok) return setError({ ...escrito, campos: { monto: escrito.mensaje } });
    // Se pide el valor correcto y se guarda la diferencia.
    const monto = tipo === "pago" ? escrito.datos - pago.monto : 0 - escrito.datos;
    const revision = revisar(datosAjuste, { tipo, monto, motivo });
    if (!revision.ok) return setError(revision);
    void enviar(() =>
      ejecutar(() => api.ajustarPago(pago.id, revision.datos), {
        mensaje: "Pago corregido.",
        cambio: "pago",
        fila: () => fila,
        alTerminar: onGuardado,
      }),
    );
  }

  return (
    <Formulario error={error} onSubmit={guardar} className="grid gap-3">
      {resumen}
      <p className="text-sm text-subtle">
        Este pago ya está confirmado. La corrección queda anotada como un ajuste, con tu nombre y el
        motivo.
      </p>
      {pago.rolReceptor === "Cobrador" && (
        <Field label="Qué pasó">
          <Select
            name="tipo"
            value={tipo}
            onChange={(evento) => setTipo(evento.target.value as TipoAjuste)}
          >
            <option value="pago">La persona pagó otro valor</option>
            <option value="recepcion">Se confirmó dinero que no llegó</option>
            {sinEntregar > 0 && (
              <option value="sin_entregar">El cobrador nunca recibió una parte</option>
            )}
          </Select>
        </Field>
      )}
      <Field label={tipo === "pago" ? "Valor correcto del pago" : "Cuánto hay que descontar"}>
        <MoneyInput
          name="monto"
          data-initial
          required
          value={valor}
          onValue={setValor}
          placeholder={tipo === "pago" ? "Ej. 45.000, o 0 si no existió" : "Ej. 10.000"}
        />
      </Field>
      <Field label="Motivo">
        <Input
          name="motivo"
          required
          maxLength={LARGO.motivo}
          value={motivo}
          onChange={(evento) => setMotivo(evento.target.value)}
          placeholder="Ej. Error al escribir el valor"
        />
      </Field>
      <FormError error={error} />
      <SubmitButton pending={pendiente}>Guardar corrección</SubmitButton>
    </Formulario>
  );
}
