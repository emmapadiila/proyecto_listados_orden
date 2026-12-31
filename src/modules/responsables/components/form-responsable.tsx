"use client";

import { FormError, Formulario } from "@/components/ui/formulario";
import { useState } from "react";
import { Notice } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/fields";
import { api } from "@/config/api";
import { useCifra } from "@/hooks/use-cifra";
import { useNegocio } from "@/hooks/use-datos";
import { useEnvio } from "@/hooks/use-envio";
import type { Responsable, Rol } from "@/types/cobros";
import { estaActivo } from "@/utils/saldos";
import { LARGO } from "@/validations/comunes";
import { revisar } from "@/validations/revisar";
import { nuevoResponsable } from "../validations/esquemas";

export function FormResponsable({
  responsable,
  onGuardado,
}: {
  responsable?: Responsable;
  onGuardado: () => void;
}) {
  const { activo: actual } = useNegocio();
  const { ejecutar } = useCifra();
  const { error, setError, pendiente, enviar } = useEnvio();
  const [nombre, setNombre] = useState(responsable?.nombre ?? "");
  const [rol, setRol] = useState<Rol>(responsable?.rol ?? "Cobrador");
  const [correo, setCorreo] = useState(responsable?.correo ?? "");
  const [activo, setActivo] = useState(responsable ? estaActivo(responsable) : true);

  return (
    <Formulario
      error={error}
      className="grid gap-3"
      onSubmit={(evento) => {
        evento.preventDefault();
        const revision = revisar(nuevoResponsable, {
          nombre,
          rol,
          correo: correo.trim() || undefined,
        });
        if (!revision.ok) return setError(revision);
        void enviar(() =>
          ejecutar(
            () =>
              api.guardarResponsable({
                id: responsable?.id,
                ...revision.datos,
                activo: responsable && activo,
              }),
            { mensaje: "Responsable guardado.", cambio: "responsable", alTerminar: onGuardado },
          ),
        );
      }}
    >
      <Field label="Nombre">
        <Input
          name="nombre"
          data-initial
          required
          maxLength={LARGO.responsable}
          value={nombre}
          onChange={(evento) => setNombre(evento.target.value)}
          placeholder="Ej. Laura Gómez"
        />
      </Field>
      <Field label="Rol">
        <Select name="rol" value={rol} onChange={(evento) => setRol(evento.target.value as Rol)}>
          <option>Administrador</option>
          <option>Cobrador</option>
        </Select>
      </Field>
      <Field label="Correo (opcional)">
        <Input
          name="correo"
          type="email"
          maxLength={LARGO.correo}
          autoComplete="off"
          readOnly={responsable?.tieneCuenta}
          className="read-only:bg-rosewash/60"
          value={correo}
          onChange={(evento) => setCorreo(evento.target.value)}
          placeholder="Ej. laura@correo.com"
        />
      </Field>
      <p className="text-sm text-subtle">
        {responsable?.tieneCuenta
          ? "Ya entra con su propia cuenta."
          : "Entrará a este negocio al crear su cuenta con ese correo. Cifra no envía la invitación: avísale tú."}
      </p>
      {responsable && responsable.id !== actual.id && (
        <label className="flex min-h-11 items-center gap-2 text-sm font-bold">
          <input
            type="checkbox"
            checked={activo}
            onChange={(evento) => setActivo(evento.target.checked)}
            className="size-5 accent-berry"
          />
          Sigue cobrando en este negocio
        </label>
      )}
      {responsable && estaActivo(responsable) && !activo && (
        <Notice tone="warn">
          Ya no podrá entrar ni recibir pagos. Su historial se conserva, y el dinero que aún no haya
          entregado seguirá en «Entregas de dinero».
        </Notice>
      )}
      <FormError error={error} />
      <SubmitButton pending={pendiente}>Guardar responsable</SubmitButton>
    </Formulario>
  );
}
