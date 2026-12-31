"use client";

import { FormError, Formulario } from "@/components/ui/formulario";
import { useState } from "react";
import { Button, SubmitButton } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/fields";
import { api } from "@/config/api";
import { useCifra } from "@/hooks/use-cifra";
import { useEnvio } from "@/hooks/use-envio";
import type { ListadoConResumen } from "@/types/api";
import { plural } from "@/utils/texto";
import { LARGO } from "@/validations/comunes";
import { revisar } from "@/validations/revisar";
import { datosDuplicado } from "../validations/esquemas";

/** Crea otro listado con la misma configuración, sin compras, pagos ni deudas. */
export function FormDuplicar({
  listado,
  onGuardado,
}: {
  listado: ListadoConResumen;
  onGuardado: (listado: { id: string }) => void;
}) {
  const { ejecutar, cerrar } = useCifra();
  const { error, setError, pendiente, enviar } = useEnvio();
  const [nombre, setNombre] = useState(`${listado.nombre.slice(0, LARGO.listado - 8)} (copia)`);
  const [conPersonas, setConPersonas] = useState(true);
  const { personas } = listado.resumen;

  return (
    <Formulario
      error={error}
      className="grid gap-3"
      onSubmit={(evento) => {
        evento.preventDefault();
        const revision = revisar(datosDuplicado, { nombre, conPersonas });
        if (!revision.ok) return setError(revision);
        void enviar(() =>
          ejecutar(() => api.duplicarListado(listado.id, revision.datos), {
            mensaje: "Listado duplicado.",
            cambio: "listado",
            alTerminar: onGuardado,
          }),
        );
      }}
    >
      <p className="text-sm text-subtle">
        Se copian el tipo, el precio y la categoría. <strong>No se copian</strong> compras, pagos ni
        deudas, y el listado original no cambia.
      </p>
      <Field label="Nombre del listado nuevo">
        <Input
          name="nombre"
          data-initial
          required
          maxLength={LARGO.listado}
          value={nombre}
          onChange={(evento) => setNombre(evento.target.value)}
        />
      </Field>
      {personas > 0 && (
        <label className="flex min-h-11 items-center gap-2 text-sm font-bold">
          <input
            type="checkbox"
            checked={conPersonas}
            onChange={(evento) => setConPersonas(evento.target.checked)}
            className="size-5 accent-berry"
          />
          Incluir a {personas === 1 ? "la persona" : `las ${plural(personas, "persona")}`}, en cero
        </label>
      )}
      <FormError error={error} />
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={cerrar}>Cancelar</Button>
        <SubmitButton pending={pendiente}>Duplicar</SubmitButton>
      </div>
    </Formulario>
  );
}
