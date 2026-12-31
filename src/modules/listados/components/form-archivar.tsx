"use client";

import { FormError, Formulario } from "@/components/ui/formulario";
import { Button, SubmitButton } from "@/components/ui/button";
import { api } from "@/config/api";
import { useCifra } from "@/hooks/use-cifra";
import { useEnvio } from "@/hooks/use-envio";
import type { Listado } from "@/types/cobros";

export function FormArchivar({
  listado,
  onGuardado,
}: {
  listado: Listado;
  onGuardado: () => void;
}) {
  const { ejecutar, cerrar } = useCifra();
  const { error, pendiente, enviar } = useEnvio();
  const archivar = !listado.archivadoEn;
  return (
    <Formulario
      error={error}
      className="grid gap-3"
      onSubmit={(evento) => {
        evento.preventDefault();
        void enviar(() =>
          ejecutar(() => api.archivarListado(listado.id, archivar), {
            mensaje: archivar ? "Listado archivado." : "Listado restaurado.",
            cambio: "listado",
            alTerminar: onGuardado,
          }),
        );
      }}
    >
      <p className="text-sm text-subtle">
        {archivar ? (
          <>
            <strong className="text-ink">{listado.nombre}</strong> dejará de aparecer entre los
            listados activos y no admitirá cambios. No se borra nada: lo que te deben sigue contando
            y puedes restaurarlo cuando quieras.
          </>
        ) : (
          <>
            <strong className="text-ink">{listado.nombre}</strong> volverá a los listados activos y
            podrás registrar personas y pagos.
          </>
        )}
      </p>
      <FormError error={error} />
      <div className="grid grid-cols-2 gap-2">
        <Button data-initial onClick={cerrar}>
          Cancelar
        </Button>
        <SubmitButton pending={pendiente}>{archivar ? "Archivar" : "Restaurar"}</SubmitButton>
      </div>
    </Formulario>
  );
}
