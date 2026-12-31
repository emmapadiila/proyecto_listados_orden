"use client";

import { FormError, Formulario } from "@/components/ui/formulario";
import { useState } from "react";
import { Notice } from "@/components/ui/badge";
import { Button, SubmitButton } from "@/components/ui/button";
import { Field, MoneyInput, Select } from "@/components/ui/fields";
import { ErrorLectura, EsqueletoFilas } from "@/components/ui/lista-progresiva";
import { api } from "@/config/api";
import { useCifra } from "@/hooks/use-cifra";
import { useDinero, useNegocio } from "@/hooks/use-datos";
import { useEnvio } from "@/hooks/use-envio";
import type { AccionEntrega } from "@/types/api";
import { formatoCop, interpretarCop } from "@/utils/dinero";
import { nombreResponsable } from "@/utils/saldos";
import { plural } from "@/utils/texto";
import { revisar } from "@/validations/revisar";
import { datosEntregaHasta } from "../validations/esquemas";

const ACCIONES = [
  { accion: "confirmar", label: "Confirmar recepción" },
  { accion: "entregar", label: "Marcar entregado" },
] as const;

export function FormEntrega({
  registroIds,
  cobradorId,
  onGuardado,
}: {
  /** Sin valor, todo el dinero de `cobradorId`. */
  registroIds?: string[];
  /** Limita el dinero al de un cobrador. */
  cobradorId?: string;
  onGuardado: () => void;
}) {
  const { negocio, esAdmin } = useNegocio();
  const { data, error: errorLectura, refetch } = useDinero({ registroIds, cobradorId });
  const { ejecutar } = useCifra();
  const { error, setError, pendiente, enviar } = useEnvio();
  const [accion, setAccion] = useState<AccionEntrega>(esAdmin ? "confirmar" : "entregar");
  const [filtro, setFiltro] = useState(cobradorId ?? "");
  const [parcial, setParcial] = useState("");

  if (!data) {
    return errorLectura ? (
      <ErrorLectura error={errorLectura} onReintentar={() => void refetch()} />
    ) : (
      <EsqueletoFilas filas={3} />
    );
  }

  // Confirmar incluye también lo que el cobrador entrega en ese momento.
  const cuentas = data
    .map(({ cobradorId: id, ...dinero }) =>
      accion === "confirmar"
        ? { id, monto: dinero.sinEntregar + dinero.porConfirmar, personas: dinero.personas }
        : { id, monto: dinero.sinEntregar, personas: dinero.personasSinEntregar },
    )
    .filter(({ monto }) => monto > 0);
  const incluidas = cuentas.filter(({ id }) => !filtro || id === filtro);
  const disponible = incluidas.reduce((suma, { monto }) => suma + monto, 0);
  const personas = incluidas.reduce((suma, cuenta) => suma + cuenta.personas, 0);

  function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    const revision = revisar(datosEntregaHasta(disponible), {
      registroIds,
      monto: interpretarCop(parcial) ?? null,
      cobradorId: filtro || undefined,
    });
    if (!revision.ok) return setError(revision);
    void enviar(() =>
      ejecutar(() => api.registrarEntrega({ accion, ...revision.datos }), {
        mensaje: accion === "confirmar" ? "Recepción confirmada." : "Entrega registrada.",
        cambio: "entrega",
        alTerminar: onGuardado,
      }),
    );
  }

  return (
    <Formulario error={error} onSubmit={guardar} className="grid gap-3">
      {esAdmin && (
        <div role="group" aria-label="Tipo de entrega" className="grid grid-cols-2 gap-2">
          {ACCIONES.map((opcion) => (
            <Button
              key={opcion.accion}
              aria-pressed={accion === opcion.accion}
              onClick={() => {
                setAccion(opcion.accion);
                setFiltro(cobradorId ?? "");
                setError(undefined);
              }}
            >
              {opcion.label}
            </Button>
          ))}
        </div>
      )}
      <p className="text-sm text-subtle">
        {accion === "confirmar"
          ? "Confirma solo lo que el administrador ya recibió. Se aplicará primero a las entregas ya reportadas."
          : "El dinero quedará como entregado, a la espera de que un administrador confirme la recepción."}
      </p>
      <Notice tone="transit">
        {plural(personas, "persona")} · Disponible: <strong>{formatoCop(disponible)}</strong>
      </Notice>
      {cuentas.length > 1 && (
        <Field label="Filtrar por cobrador">
          <Select
            name="cobradorId"
            value={filtro}
            onChange={(evento) => setFiltro(evento.target.value)}
          >
            <option value="">Todos los cobradores</option>
            {cuentas.map(({ id }) => (
              <option key={id} value={id}>
                {nombreResponsable(negocio, id)}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field label="Monto parcial (opcional)">
        <MoneyInput
          name="monto"
          value={parcial}
          onValue={setParcial}
          placeholder="En blanco para usar el total"
        />
      </Field>
      <FormError error={error} />
      <SubmitButton pending={pendiente} disabled={!disponible}>
        {accion === "confirmar" ? "Confirmar recepción" : "Registrar entrega"}
      </SubmitButton>
    </Formulario>
  );
}
