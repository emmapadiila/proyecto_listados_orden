"use client";

import { FormError, Formulario } from "@/components/ui/formulario";
import { useRef, useState } from "react";
import { Notice } from "@/components/ui/badge";
import { Button, IconButton, SubmitButton } from "@/components/ui/button";
import { Field, Input, MoneyInput } from "@/components/ui/fields";
import { Icon } from "@/components/ui/icon";
import { api } from "@/config/api";
import { useCifra } from "@/hooks/use-cifra";
import { useSugerencias } from "@/hooks/use-datos";
import { useEnvio } from "@/hooks/use-envio";
import { datosPersona } from "@/modules/listados/validations/esquemas";
import { cotizar } from "@/modules/listados/validations/importacion";
import type { Listado, Producto, Registro } from "@/types/cobros";
import { formatoCop, interpretarCop } from "@/utils/dinero";
import { formatoPeso, leerCantidad, leerPeso, separarPeso } from "@/utils/peso";
import { normalizar, plural } from "@/utils/texto";
import { LARGO } from "@/validations/comunes";
import { revisar } from "@/validations/revisar";

/** Línea del formulario tal como se escribe. */
interface Linea {
  clave: string;
  id?: string;
  concepto: string;
  valor: string;
  libras: string;
  onzas: string;
  unidades: string;
  /** El valor escrito manda sobre el calculado con el precio. */
  manual: boolean;
}

const lineaVacia = (): Linea => ({
  clave: crypto.randomUUID(),
  concepto: "",
  valor: "",
  libras: "",
  onzas: "",
  unidades: "",
  manual: false,
});

const texto = (numero?: number) => (numero ? String(numero).replace(".", ",") : "");

function lineaDe(producto: Producto, listado: Listado): Linea {
  const { libras, onzas } = separarPeso(producto.pesoOz ?? 0);
  return {
    clave: producto.id,
    id: producto.id,
    concepto: producto.concepto,
    valor: formatoCop(producto.monto),
    libras: texto(libras),
    onzas: texto(onzas),
    unidades: texto(producto.cantidad),
    manual: cotizar(listado, producto) !== producto.monto,
  };
}

function calcular(listado: Listado, linea: Linea) {
  const pesoOz = leerPeso(linea.libras, linea.onzas);
  const cantidad = leerCantidad(linea.unidades);
  const cotizado = cotizar(listado, { pesoOz, cantidad });
  const automatico = !linea.manual && cotizado !== undefined;
  return {
    pesoOz,
    cantidad,
    cotizado,
    automatico,
    monto: automatico ? cotizado : interpretarCop(linea.valor),
  };
}

/** Agrega una persona al listado o edita su registro. */
export function FormPersona({
  listado,
  registro,
  nombreInicial = "",
  onGuardado,
}: {
  listado: Listado;
  registro?: Registro;
  nombreInicial?: string;
  onGuardado: () => void;
}) {
  const { ejecutar } = useCifra();
  const { error, setError, pendiente, enviar } = useEnvio();
  const campoNombre = useRef<HTMLInputElement>(null);
  const [nombre, setNombre] = useState(nombreInicial);
  const [elegida, setElegida] = useState(Boolean(registro));
  /** Personas guardadas sin cerrar la ventana, de la primera a la última. */
  const [guardadas, setGuardadas] = useState<string[]>([]);
  const [lineas, setLineas] = useState<Linea[]>(() =>
    registro ? registro.productos.map((producto) => lineaDe(producto, listado)) : [lineaVacia()],
  );

  const [devolucion, setDevolucion] = useState(registro?.fechaDevolucion ?? "");
  const esPrestamo = listado.clase === "prestamo";
  const clave = normalizar(nombre);
  const { data: sugerencias } = useSugerencias(listado.id, registro ? "" : nombre);
  const sugeridas =
    clave && !elegida
      ? (sugerencias?.clientes ?? []).filter((persona) =>
          normalizar(persona.nombre).includes(clave),
        )
      : [];
  const yaEsta =
    !registro && clave && sugerencias?.enListado.some((otro) => normalizar(otro) === clave);
  const calculos = lineas.map((linea) => ({ linea, ...calcular(listado, linea) }));
  const total = calculos.reduce((suma, { monto = 0 }) => suma + (monto > 0 ? monto : 0), 0);

  function cambiar(claveLinea: string, cambio: Partial<Linea>) {
    setLineas((previas) =>
      previas.map((linea) => (linea.clave === claveLinea ? { ...linea, ...cambio } : linea)),
    );
  }

  async function guardar(evento: React.SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    const boton = (evento.nativeEvent as SubmitEvent).submitter;
    const agregarOtra = boton?.getAttribute("value") === "otra";
    const revision = revisar(datosPersona, {
      nombre,
      fechaDevolucion: devolucion || undefined,
      productos: calculos.map(({ linea, monto, pesoOz, cantidad }) => ({
        id: linea.id,
        concepto: linea.concepto.trim() || (esPrestamo ? "Préstamo" : "Compra"),
        // Quien no escribe el valor debe saberlo aquí: la API lo calcularía o lo rechazaría.
        monto: monto ?? null,
        pesoOz,
        cantidad: linea.unidades.trim() ? cantidad : undefined,
      })),
    });
    if (!revision.ok) {
      const linea = /^productos\.(\d+)/.exec(Object.keys(revision.campos)[0] ?? "")?.[1];
      const cual = linea && lineas.length > 1 ? `Línea ${Number(linea) + 1}: ` : "";
      return setError({ ...revision, mensaje: cual + revision.mensaje });
    }
    const guardado = await enviar(() =>
      ejecutar(
        () =>
          api.guardarPersona(listado.id, {
            ...revision.datos,
            registroId: registro?.id,
            // Vacío al editar quita la fecha; al añadir a quien ya está, conserva la que tenía.
            fechaDevolucion: devolucion || (registro?.fechaDevolucion ? null : undefined),
          }),
        {
          mensaje: registro
            ? "Información actualizada."
            : agregarOtra
              ? undefined
              : "Persona guardada en el listado.",
          cambio: "persona",
          fila: ({ registroId }) => ({ listadoId: listado.id, registroId }),
          alTerminar: agregarOtra ? undefined : onGuardado,
        },
      ),
    );
    if (guardado && agregarOtra) {
      setGuardadas((previas) => [...previas, nombre.trim()]);
      setNombre("");
      setElegida(false);
      setDevolucion("");
      // Quienes van seguidos suelen llevar lo mismo: se conserva el concepto.
      setLineas([{ ...lineaVacia(), concepto: lineas[0]?.concepto ?? "" }]);
      campoNombre.current?.focus();
    }
  }

  return (
    <Formulario error={error} onSubmit={guardar} className="grid gap-3">
      {guardadas.length > 0 && (
        <Notice tone="ok" role="status">
          <strong>{guardadas.at(-1)}</strong> se guardó en el listado
          {guardadas.length > 1 && ` · ${plural(guardadas.length, "persona")} en esta tanda`}.
        </Notice>
      )}
      <Field label="Nombre de la persona">
        <Input
          ref={campoNombre}
          name="nombre"
          data-initial
          required
          maxLength={LARGO.persona}
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="next"
          value={nombre}
          onChange={(evento) => {
            setNombre(evento.target.value);
            setElegida(false);
          }}
          placeholder="Ej. Carlos Pérez"
        />
      </Field>
      {sugeridas.length > 0 && (
        <div role="group" aria-label="Personas sugeridas" className="flex flex-wrap gap-1.5">
          {sugeridas.map((persona) => (
            <Button
              key={persona.id}
              icon="people"
              onClick={() => {
                setNombre(persona.nombre);
                setElegida(true);
              }}
            >
              {persona.nombre}
            </Button>
          ))}
        </div>
      )}
      {yaEsta && (
        <Notice tone="ok">
          Esta persona ya está en el listado. Sus productos se añadirán al mismo registro.
        </Notice>
      )}

      {calculos.map(({ linea, pesoOz, cotizado, automatico }, indice) => {
        const varias = lineas.length > 1;
        const actualizar = (cambio: Partial<Linea>) => cambiar(linea.clave, cambio);
        return (
          <div
            key={linea.clave}
            className={`grid gap-2 ${varias ? "animate-screen rounded-[18px] border border-line bg-canvas p-3" : ""}`}
          >
            {varias && (
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-extrabold">
                  {esPrestamo ? "Préstamo" : "Producto"} {indice + 1}
                </p>
                <IconButton
                  icon="close"
                  label={`Quitar línea ${indice + 1}`}
                  className="rounded-lg bg-paper text-berry"
                  onClick={() =>
                    setLineas((previas) => previas.filter((otra) => otra.clave !== linea.clave))
                  }
                />
              </div>
            )}
            <Field label="Concepto (opcional)">
              <Input
                name={`productos.${indice}.concepto`}
                maxLength={LARGO.concepto}
                value={linea.concepto}
                onChange={(evento) => actualizar({ concepto: evento.target.value })}
                placeholder={esPrestamo ? "Ej. Adelanto de quincena" : "Ej. Costilla"}
              />
            </Field>
            {(!esPrestamo || linea.libras || linea.onzas) && (
              <fieldset className="grid min-w-0 gap-2 rounded-[16px] border border-[#f1dcca] bg-linear-to-br from-vanilla/55 to-rosewash/55 px-3 pt-2 pb-3">
                <legend className="px-1.5 text-sm font-extrabold text-berry">
                  <span className="flex items-center gap-1.5">
                    <Icon name="scale" size={17} /> Peso (opcional)
                  </span>
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Libras (lb)">
                    <Input
                      name={`productos.${indice}.pesoOz`}
                      inputMode="decimal"
                      maxLength={12}
                      value={linea.libras}
                      onChange={(evento) => actualizar({ libras: evento.target.value })}
                      placeholder="Ej. 5,5"
                    />
                  </Field>
                  <Field label="Onzas (oz)">
                    <Input
                      inputMode="decimal"
                      maxLength={12}
                      value={linea.onzas}
                      onChange={(evento) => actualizar({ onzas: evento.target.value })}
                      placeholder="Ej. 12"
                    />
                  </Field>
                </div>
                <p className="text-sm text-subtle">
                  {pesoOz ? (
                    <strong className="text-berry">{formatoPeso(pesoOz)}</strong>
                  ) : (
                    "Ejemplos: 5½ lb, o 6 lb y 12 oz."
                  )}
                </p>
              </fieldset>
            )}
            {(listado.precio && listado.unidad === "unidad") || linea.unidades ? (
              <Field label="Cantidad de unidades (opcional)">
                <Input
                  name={`productos.${indice}.cantidad`}
                  inputMode="decimal"
                  maxLength={10}
                  value={linea.unidades}
                  onChange={(evento) => actualizar({ unidades: evento.target.value })}
                  placeholder="Ej. 2"
                />
              </Field>
            ) : null}
            <Field label={esPrestamo ? "Valor prestado" : "Valor de la compra"}>
              <MoneyInput
                name={`productos.${indice}.monto`}
                required={!automatico}
                readOnly={automatico}
                className="read-only:bg-rosewash/60"
                value={automatico ? formatoCop(cotizado ?? 0) : linea.valor}
                onValue={(valor) => {
                  if (!automatico) actualizar({ valor });
                }}
                placeholder="Ej. 50.000"
              />
            </Field>
            {cotizado !== undefined && (
              <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm text-subtle">
                <span>
                  {formatoCop(listado.precio ?? 0)} por {listado.unidad}
                  {automatico && " · cálculo automático"}
                </span>
                <button
                  type="button"
                  className="min-h-11 rounded-lg px-1 text-left font-extrabold text-berry"
                  onClick={() =>
                    actualizar({
                      manual: automatico,
                      valor: automatico && !linea.valor ? formatoCop(cotizado) : linea.valor,
                    })
                  }
                >
                  {automatico ? "Ingresar valor manual" : "Usar cálculo automático"}
                </button>
              </div>
            )}
          </div>
        );
      })}

      <Button
        icon="plus"
        className="justify-self-start text-berry"
        onClick={() => setLineas((previas) => [...previas, lineaVacia()])}
      >
        {esPrestamo ? "Agregar otro préstamo" : "Agregar producto"}
      </Button>
      {esPrestamo && (
        <Field label="Fecha de devolución (opcional)">
          <Input
            name="fechaDevolucion"
            type="date"
            min="2000-01-01"
            max="2099-12-31"
            value={devolucion}
            onChange={(evento) => setDevolucion(evento.target.value)}
          />
        </Field>
      )}
      <p className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-rosewash px-3 py-2.5 text-sm font-bold">
        Total
        <strong className="text-base text-berry">{formatoCop(total)}</strong>
      </p>
      <FormError error={error} />
      <div className={`grid gap-2 ${registro ? "" : "sm:grid-cols-2"}`}>
        <SubmitButton pending={pendiente}>Guardar</SubmitButton>
        {!registro && (
          <Button type="submit" value="otra" icon="plus" disabled={pendiente}>
            Guardar y agregar otra
          </Button>
        )}
      </div>
    </Formulario>
  );
}
