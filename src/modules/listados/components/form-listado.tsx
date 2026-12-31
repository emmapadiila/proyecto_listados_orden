"use client";

import { FormError, Formulario } from "@/components/ui/formulario";
import { useState } from "react";
import { Notice } from "@/components/ui/badge";
import { Button, SubmitButton } from "@/components/ui/button";
import { Field, Input, MoneyInput, Select } from "@/components/ui/fields";
import { api } from "@/config/api";
import { useCifra } from "@/hooks/use-cifra";
import { useNegocio } from "@/hooks/use-datos";
import { useEnvio } from "@/hooks/use-envio";
import type { ClaseListado, Listado, UnidadPrecio } from "@/types/cobros";
import { formatoCop, interpretarCop } from "@/utils/dinero";
import { LARGO } from "@/validations/comunes";
import { revisar } from "@/validations/revisar";
import { cambioListado, nuevoListado } from "../validations/esquemas";

const CLASES = [
  { clase: "venta", label: "Ventas", icon: "bag" },
  { clase: "prestamo", label: "Préstamos", icon: "coins" },
] as const;

/** Crea un listado, o cambia el nombre y la configuración de uno existente. */
export function FormListado({
  claseInicial = "venta",
  listado,
  onGuardado,
}: {
  claseInicial?: ClaseListado;
  listado?: Listado;
  onGuardado: (listado: { id: string }) => void;
}) {
  const { ejecutar } = useCifra();
  const { negocio } = useNegocio();
  const { error, setError, pendiente, enviar } = useEnvio();
  const [clase, setClase] = useState<ClaseListado>(listado?.clase ?? claseInicial);
  const [nombre, setNombre] = useState(listado?.nombre ?? "");
  const [unidad, setUnidad] = useState<UnidadPrecio>(listado?.unidad ?? "libra");
  const [categoriaId, setCategoriaId] = useState(listado?.categoriaId ?? "");
  const [precio, setPrecio] = useState(() => {
    const inicial = listado ? listado.precio : negocio.precioLibra;
    return inicial ? formatoCop(inicial) : "";
  });
  const sugerido = !listado && negocio.precioLibra ? formatoCop(negocio.precioLibra) : "";

  function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    const valor = clase === "venta" ? interpretarCop(precio) : undefined;
    const comunes = { nombre, unidad };
    let guardarlo: () => Promise<{ id: string }>;
    if (listado) {
      const cambio = revisar(cambioListado, {
        ...comunes,
        precio: valor ?? null,
        categoriaId: categoriaId || null,
      });
      if (!cambio.ok) return setError(cambio);
      guardarlo = () => api.editarListado(listado.id, cambio.datos).then(() => listado);
    } else {
      const nuevo = revisar(nuevoListado, {
        ...comunes,
        clase,
        precio: valor,
        categoriaId: categoriaId || undefined,
      });
      if (!nuevo.ok) return setError(nuevo);
      guardarlo = () => api.crearListado(nuevo.datos);
    }
    void enviar(() =>
      ejecutar(guardarlo, {
        mensaje: listado ? "Listado actualizado." : "Listado creado.",
        cambio: "listado",
        alTerminar: onGuardado,
      }),
    );
  }

  return (
    <Formulario error={error} onSubmit={guardar} className="grid gap-3">
      {!listado && (
        <div role="group" aria-label="Tipo de listado" className="grid grid-cols-2 gap-2">
          {CLASES.map((opcion) => (
            <Button
              key={opcion.clase}
              icon={opcion.icon}
              aria-pressed={clase === opcion.clase}
              onClick={() => setClase(opcion.clase)}
            >
              {opcion.label}
            </Button>
          ))}
        </div>
      )}
      <Field label="Nombre">
        <Input
          name="nombre"
          data-initial
          required
          maxLength={LARGO.listado}
          value={nombre}
          onChange={(evento) => setNombre(evento.target.value)}
          placeholder={clase === "venta" ? "Ej. Pollos — Lista 1" : "Ej. Préstamos de julio"}
        />
      </Field>
      {clase === "venta" && (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,.75fr)] gap-2">
          <Field label="Precio (opcional)">
            <MoneyInput name="precio" value={precio} onValue={setPrecio} placeholder="Ej. 12.500" />
          </Field>
          <Field label="Precio por">
            <Select
              name="unidad"
              value={unidad}
              onChange={(evento) => {
                setUnidad(evento.target.value as UnidadPrecio);
                // El precio sugerido es por libra: no sirve para unidades.
                if (sugerido && precio === sugerido) setPrecio("");
              }}
            >
              <option value="libra">Libra</option>
              <option value="unidad">Unidad</option>
            </Select>
          </Field>
        </div>
      )}
      {negocio.categorias.length > 0 && (
        <Field label="Categoría (opcional)">
          <Select
            name="categoriaId"
            value={categoriaId}
            onChange={(evento) => setCategoriaId(evento.target.value)}
          >
            <option value="">Sin categoría</option>
            {negocio.categorias.map(({ id, nombre: categoria }) => (
              <option key={id} value={id}>
                {categoria}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {listado?.clase === "venta" && (
        <Notice tone="neutral">
          El precio nuevo se usará en los próximos productos. Los que ya están anotados conservan su
          valor.
        </Notice>
      )}
      <FormError error={error} />
      <SubmitButton pending={pendiente}>
        {listado ? "Guardar cambios" : "Crear y abrir listado"}
      </SubmitButton>
    </Formulario>
  );
}
