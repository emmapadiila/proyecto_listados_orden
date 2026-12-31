"use client";

import { type Fallo, FormError, Formulario } from "@/components/ui/formulario";
import { useState } from "react";
import { Button, SubmitButton } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/fields";
import { api } from "@/config/api";
import { useCifra } from "@/hooks/use-cifra";
import { useEnvio } from "@/hooks/use-envio";
import { datosMetodo } from "@/modules/espacios/validations/esquemas";
import { datosCategoria } from "@/modules/listados/validations/esquemas";
import type { Categoria, Metodo } from "@/types/cobros";
import { LARGO } from "@/validations/comunes";
import { revisar } from "@/validations/revisar";

/** Categorías y métodos solo tienen un nombre. */
function FormNombre({
  inicial = "",
  ejemplo,
  nota,
  maximo,
  guardar,
}: {
  inicial?: string;
  ejemplo: string;
  nota?: string;
  maximo: number;
  /** Revisa y guarda. Devuelve el fallo, si lo hay. */
  guardar: (nombre: string) => Promise<Fallo | undefined>;
}) {
  const { cerrar } = useCifra();
  const { error, pendiente, enviar } = useEnvio();
  const [nombre, setNombre] = useState(inicial);
  return (
    <Formulario
      error={error}
      className="grid gap-3"
      onSubmit={(evento) => {
        evento.preventDefault();
        void enviar(() => guardar(nombre));
      }}
    >
      <Field label="Nombre">
        <Input
          name="nombre"
          data-initial
          required
          maxLength={maximo}
          autoComplete="off"
          value={nombre}
          onChange={(evento) => setNombre(evento.target.value)}
          placeholder={ejemplo}
        />
      </Field>
      {nota && <p className="text-sm text-subtle">{nota}</p>}
      <FormError error={error} />
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={cerrar}>Cancelar</Button>
        <SubmitButton pending={pendiente}>Guardar</SubmitButton>
      </div>
    </Formulario>
  );
}

export function FormCategoria({
  categoria,
  onGuardado,
}: {
  categoria?: Categoria;
  onGuardado: () => void;
}) {
  const { ejecutar } = useCifra();
  return (
    <FormNombre
      inicial={categoria?.nombre}
      ejemplo="Ej. Pollos"
      maximo={LARGO.categoria}
      guardar={async (nombre) => {
        const revision = revisar(datosCategoria, { nombre });
        if (!revision.ok) return revision;
        return ejecutar(() => api.guardarCategoria({ id: categoria?.id, ...revision.datos }), {
          mensaje: "Categoría guardada.",
          cambio: "negocio",
          alTerminar: onGuardado,
        });
      }}
    />
  );
}

export function FormMetodo({ metodo, onGuardado }: { metodo?: Metodo; onGuardado: () => void }) {
  const { ejecutar } = useCifra();
  return (
    <FormNombre
      inicial={metodo?.nombre}
      ejemplo="Ej. Bancolombia"
      nota={metodo && "Los pagos ya registrados con este método mostrarán el nombre nuevo."}
      maximo={LARGO.metodo}
      guardar={async (nombre) => {
        const revision = revisar(datosMetodo, { nombre, activo: metodo?.activo });
        if (!revision.ok) return revision;
        return ejecutar(() => api.guardarMetodo({ id: metodo?.id, ...revision.datos }), {
          mensaje: "Método de pago guardado.",
          cambio: "negocio",
          alTerminar: onGuardado,
        });
      }}
    />
  );
}

export function EliminarCategoria({
  categoria,
  onGuardado,
}: {
  categoria: Categoria;
  onGuardado: () => void;
}) {
  const { ejecutar, cerrar } = useCifra();
  const { error, pendiente, enviar } = useEnvio();
  return (
    <Formulario
      error={error}
      className="grid gap-3"
      onSubmit={(evento) => {
        evento.preventDefault();
        void enviar(() =>
          ejecutar(() => api.eliminarCategoria(categoria.id), {
            mensaje: "Categoría eliminada.",
            cambio: "negocio",
            alTerminar: onGuardado,
          }),
        );
      }}
    >
      <p className="text-sm text-subtle">
        Se eliminará <strong className="text-ink">{categoria.nombre}</strong>. Sus listados no se
        borran: quedan sin categoría.
      </p>
      <FormError error={error} />
      <div className="grid grid-cols-2 gap-2">
        <Button data-initial onClick={cerrar}>
          Cancelar
        </Button>
        <SubmitButton pending={pendiente} pendingLabel="Eliminando…">
          Eliminar
        </SubmitButton>
      </div>
    </Formulario>
  );
}
