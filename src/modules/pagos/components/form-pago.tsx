"use client";

import { useState } from "react";
import { FormError } from "@/components/ui/badge";
import { Button, SubmitButton } from "@/components/ui/button";
import { Field, Input, MoneyInput } from "@/components/ui/fields";
import { api } from "@/config/api";
import { useCifra } from "@/hooks/use-cifra";
import { useNegocio } from "@/hooks/use-datos";
import { useEnvio } from "@/hooks/use-envio";
import { SelectorResponsable } from "@/modules/responsables/components/selector-responsable";
import type { MetodoPago } from "@/types/cobros";
import { formatoCop, interpretarCop } from "@/utils/dinero";
import { ahoraLocal, aInstante } from "@/utils/fechas";
import { metodoPredeterminado, metodosActivos } from "@/utils/metodos";
import { esAdministrador } from "@/utils/saldos";
import { revisar } from "@/validations/revisar";
import { datosPagoHasta } from "../validations/esquemas";

/** Último método usado mientras la aplicación sigue abierta: varios cobros seguidos suelen repetirlo. */
let ultimoMetodo: MetodoPago | undefined;

export function FormPago({
  registroId,
  listadoId,
  saldo,
  modo,
  onGuardado,
}: {
  registroId: string;
  listadoId: string;
  saldo: number;
  /**
   * - `completo`: paga todo el saldo.
   * - `abono`: se escribe el monto.
   * - `cobrar`: viene escrito el saldo y se puede bajar.
   */
  modo: "completo" | "abono" | "cobrar";
  onGuardado: () => void;
}) {
  const { negocio, activo } = useNegocio();
  const { ejecutar } = useCifra();
  const { error, setError, pendiente, enviar } = useEnvio();
  const metodos = metodosActivos(negocio).map(({ nombre }) => nombre);
  const [metodo, setMetodo] = useState<MetodoPago | undefined>(
    () => metodoPredeterminado(negocio) ?? metodos.find((nombre) => nombre === ultimoMetodo),
  );
  const [receptorId, setReceptorId] = useState(activo.id);
  const [escrito, setEscrito] = useState(modo === "cobrar" ? formatoCop(saldo) : "");
  const [anterior, setAnterior] = useState(false);
  const [fecha, setFecha] = useState("");

  const monto = modo === "completo" ? saldo : interpretarCop(escrito);
  const pagaTodo = modo === "completo" || (modo === "cobrar" && monto === saldo);
  const receptor = negocio.responsables.find(({ id }) => id === receptorId);

  function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    const revision = revisar(datosPagoHasta(saldo), {
      monto: pagaTodo ? null : monto,
      // Lo que dice el botón: si cambió, no se cobra otra cifra sin preguntar.
      saldo: pagaTodo ? saldo : undefined,
      metodo,
      receptorId,
      fecha: anterior ? aInstante(fecha) : undefined,
    });
    if (!revision.ok) return setError(revision.mensaje);
    const { datos } = revision;
    void enviar(() =>
      ejecutar(() => api.registrarPago(registroId, datos), {
        mensaje: datos.monto
          ? `Abono de ${formatoCop(datos.monto)} registrado.`
          : "Pago completo registrado.",
        cambio: "pago",
        fila: () => ({ listadoId, registroId }),
        alTerminar: () => {
          ultimoMetodo = metodo;
          onGuardado();
        },
      }),
    );
  }

  return (
    <form onSubmit={guardar} className="grid gap-3">
      <p className="rounded-xl bg-canvas p-3 text-sm">
        Saldo pendiente: <strong>{formatoCop(saldo)}</strong>
        {!pagaTodo && monto !== undefined && monto > 0 && monto <= saldo && (
          <span className="block text-subtle">Quedaría por pagar: {formatoCop(saldo - monto)}</span>
        )}
      </p>
      {modo !== "completo" && (
        <Field label={modo === "cobrar" ? "Cuánto pagó" : "Monto del abono"}>
          <MoneyInput
            data-initial
            required
            className="min-h-14 text-xl font-extrabold"
            value={escrito}
            onFocus={(evento) => {
              // Escribir reemplaza el saldo propuesto.
              if (modo === "cobrar") evento.target.select();
            }}
            onValue={(texto) => {
              setEscrito(texto);
              setError(undefined);
            }}
            placeholder="Ej. 10.000"
          />
        </Field>
      )}
      <fieldset className="min-w-0">
        <legend className="mb-1.5 text-sm font-bold">Método de pago</legend>
        <div className="flex flex-wrap gap-1.5">
          {metodos.map((opcion) => (
            <Button
              key={opcion}
              className="max-w-full break-words"
              aria-pressed={metodo === opcion}
              onClick={() => {
                setMetodo(opcion);
                setError(undefined);
              }}
            >
              {opcion}
            </Button>
          ))}
        </div>
      </fieldset>
      {esAdministrador(activo) && (
        <SelectorResponsable
          label="Quién recibió el dinero"
          value={receptorId}
          onValue={setReceptorId}
        />
      )}
      <p className="text-sm text-subtle">
        {receptor?.rol === "Administrador"
          ? "El dinero queda confirmado al guardar."
          : "El dinero quedará pendiente de entrega al administrador."}
      </p>
      <label className="flex min-h-11 items-center gap-2 text-sm font-bold">
        <input
          type="checkbox"
          checked={anterior}
          onChange={(evento) => setAnterior(evento.target.checked)}
          className="size-5 accent-berry"
        />
        Registrar un pago anterior
      </label>
      {anterior && (
        <Field label="Fecha y hora del pago">
          <Input
            type="datetime-local"
            required
            max={ahoraLocal()}
            value={fecha}
            onChange={(evento) => setFecha(evento.target.value)}
          />
        </Field>
      )}
      <FormError error={error} />
      <SubmitButton pending={pendiente}>
        {modo === "completo"
          ? "Confirmar pago completo"
          : pagaTodo
            ? `Cobrar ${formatoCop(saldo)}`
            : "Guardar abono"}
      </SubmitButton>
    </form>
  );
}
