"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge, Notice, type Tono } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchField, Select } from "@/components/ui/fields";
import { FilterChips } from "@/components/ui/filter-chips";
import { Icon } from "@/components/ui/icon";
import { ErrorLectura, EsqueletoFilas, ListaProgresiva } from "@/components/ui/lista-progresiva";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { useCobros } from "@/hooks/cobros";
import { useCifra } from "@/hooks/use-cifra";
import { useListado, useNegocio, useRegistros } from "@/hooks/use-datos";
import { useBusqueda, useFiltros } from "@/hooks/use-filtros";
import type { FilaRegistro, FiltroEstado, FiltroRegistros, ListadoConResumen } from "@/types/api";
import { formatoCop } from "@/utils/dinero";
import { codigoDe } from "@/utils/errores";
import { fechaHora } from "@/utils/fechas";
import { idConocido, opcion, texto } from "@/utils/filtros-url";
import { formatoPeso } from "@/utils/peso";
import { nombreResponsable } from "@/utils/saldos";
import { plural } from "@/utils/texto";

const VOLVER = { href: "/listados", label: "Todos los listados" };
/** El servidor mueve el dinero de 1.000 personas a la vez como máximo. */
const MAXIMO_SELECCION = 1_000;

const FILTROS: { value: FiltroEstado | "todos"; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "deben", label: "Deben" },
  { value: "pendiente", label: "Pendientes" },
  { value: "parcial", label: "Abonaron" },
  { value: "pagado", label: "Pagados" },
  { value: "sin_entregar", label: "Sin entregar" },
];

const CAMPOS = {
  buscar: texto,
  estado: opcion("todos", {
    todos: "todos",
    deben: "deben",
    pendiente: "pendientes",
    parcial: "abonaron",
    pagado: "pagados",
    sin_entregar: "sin-entregar",
  }),
  metodo: texto,
  recibio: texto,
};

export function DetalleListado({ listadoId }: { listadoId: string }) {
  const { data: listado, error, refetch } = useListado(listadoId);
  if (listado) return <Listado listado={listado} />;
  if (codigoDe(error) === "no_encontrado") {
    return (
      <PageHeader
        back={VOLVER}
        title="Listado no encontrado"
        description="Puede que se haya eliminado o que el enlace no sea correcto."
      />
    );
  }
  if (error) return <ErrorLectura error={error} onReintentar={() => void refetch()} />;
  return (
    <div className="space-y-5">
      <div className="h-24 max-w-sm animate-pulse rounded-[18px] bg-line/60" />
      <div className="h-[190px] animate-pulse rounded-[26px] bg-line/60" />
      <Card>
        <EsqueletoFilas />
      </Card>
    </div>
  );
}

function Listado({ listado }: { listado: ListadoConResumen }) {
  const { negocio } = useNegocio();
  const { abrir } = useCifra();
  const { filtros, cambiar, paginaUrl } = useFiltros(CAMPOS);
  const { buscar: q, estado: filtro } = filtros;
  const metodoId = idConocido(negocio.metodos, filtros.metodo);
  const receptorId = idConocido(negocio.responsables, filtros.recibio);
  const [busqueda, setBusqueda] = useBusqueda(q, cambiar);
  const [masFiltros, setMasFiltros] = useState(Boolean(metodoId || receptorId));
  /** Personas elegidas. `null` cuando no se está seleccionando. */
  const [seleccion, setSeleccion] = useState<Map<string, FilaRegistro> | null>(null);

  const criterios: FiltroRegistros = {
    q: q || undefined,
    estado: filtro === "todos" ? undefined : filtro,
    metodoId: metodoId || undefined,
    receptorId: receptorId || undefined,
  };
  const personas = useRegistros(listado.id, criterios);
  const { filas: visibles } = personas;
  const total = listado.resumen;
  const abierto = !listado.archivadoEn;
  const categoria = negocio.categorias.find(({ id }) => id === listado.categoriaId)?.nombre;
  const filtrosExtra = Number(Boolean(metodoId)) + Number(Boolean(receptorId));

  function alternar(fila: FilaRegistro) {
    setSeleccion((previa) => {
      const nueva = new Map(previa);
      if (!nueva.delete(fila.registroId) && nueva.size < MAXIMO_SELECCION) {
        nueva.set(fila.registroId, fila);
      }
      return nueva;
    });
  }

  const cifras: [string, string | number][] = [
    ["Personas", total.personas],
    [listado.clase === "prestamo" ? "Total prestado" : "Total listado", formatoCop(total.total)],
    ["Total pagado", formatoCop(total.pagado)],
    ["Por cobrar", formatoCop(total.debe)],
    ["Recibido por admin.", formatoCop(total.confirmado)],
    ["Sin entregar", formatoCop(total.sinEntregar)],
  ];

  return (
    <>
      <PageHeader
        back={VOLVER}
        title={listado.nombre}
        description={`Creado el ${fechaHora(listado.creadoEn)} · ${nombreResponsable(negocio, listado.creadoPor)}`}
      >
        {(listado.precio || categoria) && (
          <p className="mt-2 flex flex-wrap gap-1.5 text-sm font-extrabold">
            {listado.precio && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-vanilla px-2.5 py-1 text-plum">
                <Icon name={listado.unidad === "libra" ? "scale" : "box"} size={16} />
                {formatoCop(listado.precio)} por {listado.unidad}
              </span>
            )}
            {categoria && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rosewash px-2.5 py-1 text-berry">
                <Icon name="tag" size={15} />
                {categoria}
              </span>
            )}
          </p>
        )}
      </PageHeader>
      {listado.archivadoEn && (
        <Notice tone="neutral">
          Archivado el {fechaHora(listado.archivadoEn)}. Puedes consultarlo y gestionar el dinero
          pendiente de entrega, pero no cambiar personas ni registrar pagos.
        </Notice>
      )}

      <Resumen total={total} cifras={cifras} esPrestamo={listado.clase === "prestamo"} />

      <Card aria-labelledby="titulo-personas">
        <div className="grid grid-cols-1 gap-3 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="titulo-personas" className="text-lg font-extrabold tracking-tight">
                Personas
              </h2>
              <p role="status" className="text-sm text-subtle">
                {personas.data ? `${personas.total} de ${total.personas}` : "Cargando…"}
              </p>
            </div>
            {abierto && (
              <Button
                variant="primary"
                icon="plus"
                className="min-h-12"
                onClick={() => abrir({ tipo: "agregar-persona", listadoId: listado.id })}
              >
                Agregar persona
              </Button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            <SearchField
              value={busqueda}
              onValue={setBusqueda}
              label="Buscar en este listado"
              placeholder="Buscar persona"
            />
            <div className="flex gap-2">
              {total.personas > 0 && (
                <>
                  <Button
                    icon="share"
                    className="flex-1 max-[359px]:[&>svg]:hidden"
                    onClick={() => abrir({ tipo: "compartir", listadoId: listado.id })}
                  >
                    Compartir
                  </Button>
                  <Button
                    icon={seleccion ? "close" : "check"}
                    className="flex-1 max-[359px]:[&>svg]:hidden"
                    aria-pressed={Boolean(seleccion)}
                    onClick={() => setSeleccion(seleccion ? null : new Map())}
                  >
                    {seleccion ? "Cancelar" : "Seleccionar"}
                  </Button>
                </>
              )}
              <Button
                icon="more"
                className={total.personas ? "w-11 shrink-0 px-0" : ""}
                aria-label="Más opciones del listado"
                onClick={() => abrir({ tipo: "opciones", listadoId: listado.id })}
              >
                {!total.personas && "Más opciones"}
              </Button>
            </div>
          </div>
          {(total.personas > 0 || filtro !== "todos") && (
            <div className="grid grid-cols-1 gap-2">
              <FilterChips
                label="Filtrar personas"
                options={FILTROS}
                value={filtro}
                onChange={(estado) => cambiar({ estado })}
                deslizable
              />
              <button
                type="button"
                aria-expanded={masFiltros}
                onClick={() => setMasFiltros(!masFiltros)}
                className="flex min-h-11 w-fit items-center gap-1.5 rounded-lg px-1 text-sm font-bold text-berry"
              >
                <Icon name="settings" size={16} />
                {masFiltros ? "Ocultar filtros" : "Filtrar por método o responsable"}
                {filtrosExtra > 0 && <Badge tone="brand">{filtrosExtra}</Badge>}
              </button>
              {masFiltros && (
                <div className="grid animate-screen grid-cols-2 gap-2">
                  <Select
                    aria-label="Método de pago"
                    className="text-sm"
                    value={metodoId}
                    onChange={(evento) => cambiar({ metodo: evento.target.value })}
                  >
                    <option value="">Todos los métodos</option>
                    {negocio.metodos.map(({ id, nombre }) => (
                      <option key={id} value={id}>
                        {nombre}
                      </option>
                    ))}
                  </Select>
                  <Select
                    aria-label="Quién recibió el dinero"
                    className="text-sm"
                    value={receptorId}
                    onChange={(evento) => cambiar({ recibio: evento.target.value })}
                  >
                    <option value="">Recibió: todos</option>
                    {negocio.responsables.map(({ id, nombre }) => (
                      <option key={id} value={id}>
                        {nombre}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
            </div>
          )}
          {seleccion && (
            <BarraSeleccion
              seleccion={seleccion}
              visibles={visibles}
              onSeleccionar={(filas) =>
                setSeleccion(
                  new Map(filas.slice(0, MAXIMO_SELECCION).map((fila) => [fila.registroId, fila])),
                )
              }
            />
          )}
        </div>
        <div className="border-t border-line">
          <ListaProgresiva
            consulta={personas}
            paginaUrl={paginaUrl}
            vacio={
              total.personas ? (
                <EmptyState
                  icon="people"
                  title="No hay coincidencias"
                  description="Cambia los filtros o prueba otro nombre."
                >
                  <Button
                    onClick={() =>
                      cambiar({ buscar: "", estado: "todos", metodo: "", recibio: "" })
                    }
                  >
                    Quitar filtros
                  </Button>
                </EmptyState>
              ) : (
                <EmptyState
                  icon="people"
                  title="Aún no hay personas"
                  description="Agrega una persona o pega tu listado de WhatsApp."
                >
                  {abierto && (
                    <Button
                      icon="paste"
                      onClick={() => abrir({ tipo: "importar", listadoId: listado.id })}
                    >
                      Importar WhatsApp
                    </Button>
                  )}
                </EmptyState>
              )
            }
          >
            <ul className="divide-y divide-line">
              {visibles.map((fila) => (
                <li key={fila.registroId} className="flex min-w-0 items-center pr-1 sm:pr-3">
                  {seleccion && (
                    <label className="ml-1 grid size-11 shrink-0 place-items-center rounded-lg">
                      <input
                        type="checkbox"
                        className="size-5 accent-berry"
                        aria-label={`Seleccionar a ${fila.cliente}`}
                        checked={seleccion.has(fila.registroId)}
                        onChange={() => alternar(fila)}
                      />
                    </label>
                  )}
                  <FilaPersona
                    fila={fila}
                    onClick={() =>
                      seleccion
                        ? alternar(fila)
                        : abrir({ tipo: "registro", registroId: fila.registroId })
                    }
                  />
                  {!seleccion &&
                    abierto &&
                    (fila.debe > 0 ? (
                      <button
                        type="button"
                        aria-label={`Cobrar a ${fila.cliente}`}
                        onClick={() => abrir({ tipo: "cobrar", fila })}
                        className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-rosewash text-berry transition hover:bg-petal/60 active:scale-95"
                      >
                        <Icon name="coins" size={19} />
                      </button>
                    ) : (
                      <span className="w-11 shrink-0" />
                    ))}
                </li>
              ))}
            </ul>
          </ListaProgresiva>
        </div>
      </Card>
    </>
  );
}

/** Totales del listado. Al bajar por la lista, los más importantes quedan fijos arriba. */
function Resumen({
  total,
  cifras,
  esPrestamo,
}: {
  total: ListadoConResumen["resumen"];
  cifras: [string, string | number][];
  esPrestamo: boolean;
}) {
  const seccion = useRef<HTMLElement>(null);
  const [oculto, setOculto] = useState(false);
  useEffect(() => {
    const observador = new IntersectionObserver(([entrada]) => {
      setOculto(Boolean(entrada && !entrada.isIntersecting && entrada.boundingClientRect.top < 0));
    });
    if (seccion.current) observador.observe(seccion.current);
    return () => observador.disconnect();
  }, []);

  return (
    <>
      <section
        ref={seccion}
        className="grid gap-3 rounded-[26px] border border-[#f1d8d1] bg-linear-to-br from-vanilla via-[#fff2e6] to-rosewash p-4 shadow-card sm:p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-plum-deep">
            <Icon name="wallet" size={18} /> Resumen del listado
          </h2>
          <Badge tone="brand">{esPrestamo ? "Préstamos" : "Ventas"}</Badge>
        </div>
        <dl className="grid grid-cols-3 gap-x-2 gap-y-3 rounded-[16px] border border-white bg-paper/70 p-3 sm:grid-cols-6">
          {cifras.map(([etiqueta, valor]) => (
            <div key={etiqueta} className="min-w-0">
              <dt className="text-sm leading-tight text-subtle">{etiqueta}</dt>
              <dd className="mt-1 text-[15px] leading-tight font-extrabold tracking-tight break-words xl:text-lg">
                {valor}
              </dd>
            </div>
          ))}
        </dl>
        {total.porConfirmar > 0 && (
          <p className="text-sm text-subtle">
            {formatoCop(total.porConfirmar)} entregado, pendiente de confirmación
          </p>
        )}
        <Progress paid={total.pagado} total={total.total} />
      </section>
      {oculto && (
        // Repite cifras del resumen: un lector de pantalla no las necesita dos veces.
        <div
          aria-hidden="true"
          className="fixed inset-x-0 top-0 z-20 animate-screen border-b border-[#f1d8d1] bg-linear-to-r from-vanilla via-[#fff2e6] to-rosewash pt-[env(safe-area-inset-top)] shadow-card lg:left-[218px] xl:left-[232px]"
        >
          <p className="mx-auto flex max-w-[1450px] items-baseline justify-between gap-3 px-4 py-2.5 text-sm sm:px-7 xl:px-9">
            <span className="text-subtle">
              Por cobrar <strong className="text-base text-berry">{formatoCop(total.debe)}</strong>
            </span>
            <span className="text-subtle">
              Pagado <strong className="text-ink">{formatoCop(total.pagado)}</strong>
            </span>
          </p>
        </div>
      )}
    </>
  );
}

function BarraSeleccion({
  seleccion,
  visibles,
  onSeleccionar,
}: {
  seleccion: Map<string, FilaRegistro>;
  visibles: FilaRegistro[];
  onSeleccionar: (filas: FilaRegistro[]) => void;
}) {
  const { esAdmin } = useNegocio();
  const { abrir } = useCifra();
  const hayDinero = [...seleccion.values()].some(
    ({ sinEntregar, porConfirmar }) => sinEntregar > 0 || (esAdmin && porConfirmar > 0),
  );
  return (
    <div className="flex animate-screen flex-wrap items-center gap-2 rounded-xl bg-canvas p-2.5">
      <Button disabled={!visibles.length} onClick={() => onSeleccionar(visibles)}>
        Seleccionar visibles
      </Button>
      <span role="status" className="mr-auto text-sm font-semibold text-subtle">
        {plural(seleccion.size, "seleccionada")}
      </span>
      <Button
        variant="primary"
        disabled={!hayDinero}
        onClick={() => abrir({ tipo: "entrega", registroIds: [...seleccion.keys()] })}
      >
        Gestionar recepción
      </Button>
      {seleccion.size > 0 && !hayDinero && (
        <p className="w-full text-sm text-subtle">
          No hay dinero por entregar ni confirmar en esta selección.
        </p>
      )}
    </div>
  );
}

const ESTADOS: Record<FilaRegistro["estadoPago"], [Tono, string]> = {
  sin_compras: ["neutral", "Sin compras"],
  pendiente: ["danger", "Pendiente"],
  parcial: ["warn", "Abono parcial"],
  pagado: ["ok", "Pagado"],
};

function FilaPersona({ fila, onClick }: { fila: FilaRegistro; onClick: () => void }) {
  const { cliente: nombre, total, pagado, debe, sinEntregar, porConfirmar, pesoOz: peso } = fila;
  const [tono, estado] = ESTADOS[fila.estadoPago];
  const guardando = useCobros().some(
    (cobro) => cobro.registroId === fila.registroId && cobro.estado === "guardando",
  );
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[62px] min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-2 text-left transition-colors hover:bg-rosewash/45 sm:gap-3"
    >
      <Avatar
        name={nombre}
        className="size-8 rounded-lg bg-rosewash text-xs text-berry max-sm:hidden"
      />
      <span className="min-w-0 flex-1">
        <strong className="block text-sm break-words">{nombre}</strong>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-subtle">
          {peso > 0 && (
            <span className="inline-flex items-center gap-1 font-bold text-berry">
              <Icon name="scale" size={14} />
              {formatoPeso(peso)}
            </span>
          )}
          {fila.productos > 1 && <span>{fila.productos} productos</span>}
          {debe > 0 && pagado > 0 && <span>Abonó {formatoCop(pagado)}</span>}
          {debe > 0 && <span>Debe {formatoCop(debe)}</span>}
        </span>
      </span>
      <span className="grid max-w-[47%] shrink-0 justify-items-end gap-0.5 text-right">
        <strong className="max-w-full text-sm break-words">{formatoCop(total)}</strong>
        <Badge tone={tono}>{estado}</Badge>
        {guardando && <Badge tone="neutral">Guardando…</Badge>}
        {fila.vencido && <Badge tone="danger">Vencido</Badge>}
        {sinEntregar > 0 && <Badge tone="transit">Sin entregar</Badge>}
        {porConfirmar > 0 && <Badge tone="transit">Por confirmar</Badge>}
      </span>
      <span className="text-subtle">
        <Icon name="chevron" size={15} />
      </span>
    </button>
  );
}
