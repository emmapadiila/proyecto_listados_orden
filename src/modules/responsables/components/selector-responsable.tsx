"use client";

import { Field, Select } from "@/components/ui/fields";
import { useNegocio } from "@/hooks/use-datos";
import { esAdministrador, estaActivo } from "@/utils/saldos";

/** Quién recibió el dinero. Un cobrador solo puede registrar lo que recibió él. */
export function SelectorResponsable({
  label,
  value,
  onValue,
}: {
  label: string;
  value: string;
  onValue: (id: string) => void;
}) {
  const { negocio, activo } = useNegocio();
  const opciones = negocio.responsables.filter(
    (responsable) =>
      estaActivo(responsable) && (esAdministrador(activo) || responsable.id === activo.id),
  );
  return (
    <Field label={label}>
      <Select name="receptorId" value={value} onChange={(evento) => onValue(evento.target.value)}>
        {opciones.map(({ id, nombre, rol }) => (
          <option key={id} value={id}>
            {nombre} · {rol}
          </option>
        ))}
      </Select>
    </Field>
  );
}
