"use client";

import { FormError, Formulario } from "@/components/ui/formulario";
import Link from "next/link";
import { useState } from "react";
import { Notice } from "@/components/ui/badge";
import { Button, IconButton, SubmitButton } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, MoneyInput, Select, Textarea } from "@/components/ui/fields";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { api } from "@/config/api";
import { useCifra } from "@/hooks/use-cifra";
import { useNegocio } from "@/hooks/use-datos";
import { useEnvio } from "@/hooks/use-envio";
import { MONEDAS, type Metodo, type Moneda } from "@/types/cobros";
import { formatoCop, interpretarCop } from "@/utils/dinero";
import { metodosActivos } from "@/utils/metodos";
import { estaActivo } from "@/utils/saldos";
import { plural } from "@/utils/texto";
import { cambioEspacio } from "@/modules/espacios/validations/esquemas";
import { LARGO } from "@/validations/comunes";
import { revisar } from "@/validations/revisar";

/** Datos y preferencias del negocio. Un cobrador solo puede organizar las categorías. */
export function Configuracion() {
  const { negocio, esAdmin } = useNegocio();
  return (
    <>
      <PageHeader
        back={{ href: "/perfil", label: "Tu espacio" }}
        title="Configuración"
        description="Adapta Cifra a la forma de trabajar de tu negocio."
      />
      {!esAdmin && (
        <Notice tone="neutral">
          Puedes organizar las categorías. El resto de la configuración la cambia un administrador.
        </Notice>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {esAdmin && <Preferencias />}
        <div className="grid gap-4">
          {esAdmin && <Metodos />}
          <Categorias />
          {esAdmin && (
            <Link
              href="/perfil"
              className="flex min-h-[62px] items-center gap-3 rounded-[18px] border border-line bg-paper px-4 py-2.5 shadow-card transition-colors hover:bg-rosewash/45"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-rosewash text-berry">
                <Icon name="people" size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block text-sm">Responsables</strong>
                <span className="block text-sm text-subtle">
                  {plural(negocio.responsables.filter(estaActivo).length, "activo")} · quién cobra y
                  quién confirma
                </span>
              </span>
              <span className="text-subtle">
                <Icon name="chevron" size={16} />
              </span>
            </Link>
          )}
        </div>
      </div>
    </>
  );
}

function Preferencias() {
  const { negocio } = useNegocio();
  const { ejecutar } = useCifra();
  const { error, setError, pendiente, enviar } = useEnvio();
  const [nombre, setNombre] = useState(negocio.nombre);
  const [moneda, setMoneda] = useState<Moneda>(negocio.moneda);
  const [precio, setPrecio] = useState(negocio.precioLibra ? formatoCop(negocio.precioLibra) : "");
  const [metodoId, setMetodoId] = useState(negocio.metodoPredeterminadoId ?? "");
  const [nota, setNota] = useState(negocio.notaCobro ?? "");
  const metodos = metodosActivos(negocio);
  // Pudo ocultarse en la tarjeta de métodos después de abrir la pantalla.
  const metodoElegido = metodos.some(({ id }) => id === metodoId) ? metodoId : "";

  function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    const revision = revisar(cambioEspacio, {
      nombre,
      moneda,
      precioLibra: interpretarCop(precio) ?? null,
      metodoPredeterminadoId: metodoElegido || null,
      notaCobro: nota.trim() || null,
    });
    if (!revision.ok) return setError(revision);
    void enviar(() =>
      ejecutar(() => api.configurarNegocio(revision.datos), {
        mensaje: "Configuración guardada.",
        cambio: "negocio",
      }),
    );
  }

  return (
    <Card className="p-4 sm:p-5">
      <Formulario error={error} onSubmit={guardar} className="grid gap-4">
        <CardTitle title="Negocio" description="Se aplica a todas las personas que lo usan" />
        <Field label="Nombre del negocio">
          <Input
            name="nombre"
            required
            maxLength={LARGO.negocio}
            value={nombre}
            onChange={(evento) => setNombre(evento.target.value)}
          />
        </Field>
        <Field label="Moneda">
          <Select
            name="moneda"
            value={moneda}
            onChange={(evento) => setMoneda(evento.target.value as Moneda)}
          >
            {Object.entries(MONEDAS).map(([codigo, detalle]) => (
              <option key={codigo} value={codigo}>
                {codigo} · {detalle}
              </option>
            ))}
          </Select>
        </Field>
        {moneda !== negocio.moneda && (
          <Notice tone="warn">
            Solo cambia la moneda que se muestra. Los valores ya registrados no se convierten.
          </Notice>
        )}
        <Field label="Precio por libra (opcional)">
          <MoneyInput
            name="precioLibra"
            value={precio}
            onValue={setPrecio}
            placeholder="Ej. 12.500"
          />
        </Field>
        <p className="-mt-2 text-sm text-subtle">
          Se propone al crear un listado de ventas. Puedes cambiarlo en cada uno.
        </p>
        <Field label="Método de pago preferido">
          <Select
            name="metodoPredeterminadoId"
            value={metodoElegido}
            onChange={(evento) => setMetodoId(evento.target.value)}
          >
            <option value="">El último que se usó</option>
            {metodos.map(({ id, nombre: metodo }) => (
              <option key={id} value={id}>
                {metodo}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nota de los mensajes de cobro (opcional)">
          <Textarea
            name="notaCobro"
            rows={3}
            maxLength={LARGO.nota}
            value={nota}
            onChange={(evento) => setNota(evento.target.value)}
            placeholder="Ej. Puedes pagar por Nequi al 300 000 0000"
          />
        </Field>
        <FormError error={error} />
        <SubmitButton pending={pendiente}>Guardar configuración</SubmitButton>
      </Formulario>
    </Card>
  );
}

function Metodos() {
  const { negocio } = useNegocio();
  const { abrir, ejecutar } = useCifra();
  const { error, pendiente, enviar } = useEnvio();
  const alternar = ({ id, nombre, activo }: Metodo) =>
    void enviar(() =>
      ejecutar(() => api.guardarMetodo({ id, nombre, activo: !activo }), {
        mensaje: activo ? `${nombre} ya no se ofrece al cobrar.` : `${nombre} se ofrece al cobrar.`,
        cambio: "negocio",
      }),
    );
  return (
    <Card className="grid gap-2 p-4 sm:p-5">
      <Encabezado
        titulo="Métodos de pago"
        detalle="Marca los que aceptas"
        etiqueta="Agregar método de pago"
        onAgregar={() => abrir({ tipo: "metodo" })}
      />
      <FormError error={error} />
      <ul className="divide-y divide-line" aria-busy={pendiente}>
        {negocio.metodos.map((metodo) => (
          <li key={metodo.id} className="flex min-h-[52px] items-center gap-2">
            <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-sm font-bold">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-berry"
                checked={metodo.activo}
                disabled={pendiente}
                onChange={() => alternar(metodo)}
              />
              <span className={`min-w-0 break-words ${metodo.activo ? "" : "text-subtle"}`}>
                {metodo.nombre}
              </span>
            </label>
            {metodo.propio && (
              <IconButton
                icon="edit"
                label={`Editar ${metodo.nombre}`}
                className="text-berry"
                onClick={() => abrir({ tipo: "metodo", metodo })}
              />
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Categorias() {
  const { negocio, esAdmin } = useNegocio();
  const { abrir } = useCifra();
  return (
    <Card className="grid gap-2 p-4 sm:p-5">
      <Encabezado
        titulo="Categorías"
        detalle="Para agrupar y filtrar tus listados"
        etiqueta="Agregar categoría"
        onAgregar={() => abrir({ tipo: "categoria" })}
      />
      {negocio.categorias.length ? (
        <ul className="divide-y divide-line">
          {negocio.categorias.map((categoria) => (
            <li key={categoria.id} className="flex min-h-[52px] items-center gap-1">
              <span className="text-berry">
                <Icon name="tag" size={17} />
              </span>
              <strong className="min-w-0 flex-1 pl-2 text-sm break-words">
                {categoria.nombre}
              </strong>
              <IconButton
                icon="edit"
                label={`Editar ${categoria.nombre}`}
                className="text-berry"
                onClick={() => abrir({ tipo: "categoria", categoria })}
              />
              {esAdmin && (
                <IconButton
                  icon="close"
                  label={`Eliminar ${categoria.nombre}`}
                  className="text-subtle"
                  onClick={() => abrir({ tipo: "eliminar-categoria", categoria })}
                />
              )}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon="tag"
          title="Aún no hay categorías"
          description="Crea una por producto, ruta o temporada."
        />
      )}
    </Card>
  );
}

function Encabezado({
  titulo,
  detalle,
  etiqueta,
  onAgregar,
}: {
  titulo: string;
  detalle: string;
  etiqueta: string;
  onAgregar: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <CardTitle title={titulo} description={detalle} />
      <Button icon="plus" aria-label={etiqueta} onClick={onAgregar}>
        Agregar
      </Button>
    </div>
  );
}
