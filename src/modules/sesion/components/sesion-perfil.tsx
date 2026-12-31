"use client";

import { FormError } from "@/components/ui/formulario";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/fields";
import { sesion as sesionApi } from "@/config/api";
import { useSesion } from "@/hooks/use-datos";
import { useEnvio } from "@/hooks/use-envio";
import { mensajeDe } from "@/utils/errores";

/** Cuenta, negocio y cierre de sesión. */
export function SesionPerfil() {
  const { data: sesion } = useSesion();
  const { error, pendiente, enviar } = useEnvio();

  async function cerrarSesion() {
    try {
      await sesionApi.cerrar();
      // Carga completa: no deja datos de la cuenta en la memoria de la página.
      window.location.replace("/ingresar");
    } catch (fallo) {
      return mensajeDe(fallo);
    }
  }

  return (
    <div className="grid gap-3 border-t border-line pt-4">
      {sesion && <p className="text-sm break-words text-subtle">{sesion.correo}</p>}
      {sesion && sesion.negocios.length > 1 && (
        <Field label="Negocio">
          <Select
            value={sesion.negocioId}
            onChange={(evento) => {
              sesionApi.elegirNegocio(evento.target.value);
              window.location.replace("/listados");
            }}
          >
            {sesion.negocios.map(({ id, nombre, rol }) => (
              <option key={id} value={id}>
                {nombre} · {rol}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <FormError error={error} />
      <Button
        icon="exit"
        className="justify-self-start"
        disabled={pendiente}
        onClick={() => void enviar(cerrarSesion)}
      >
        {pendiente ? "Cerrando…" : "Cerrar sesión"}
      </Button>
    </div>
  );
}
