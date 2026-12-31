"use client";

import Link from "next/link";
import { rutaListado } from "@/components/navigation/rutas";
import { NotebookArt } from "@/components/shared/notebook-art";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchField, Select } from "@/components/ui/fields";
import { FilterChips } from "@/components/ui/filter-chips";
import { Icon } from "@/components/ui/icon";
import { ListaProgresiva } from "@/components/ui/lista-progresiva";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { StatCards } from "@/components/ui/stat-cards";
import { useCifra } from "@/hooks/use-cifra";
import { useListados, useNegocio, useResumen } from "@/hooks/use-datos";
import { useBusqueda, useFiltros } from "@/hooks/use-filtros";
import type { ListadoConResumen } from "@/types/api";
import type { ClaseListado } from "@/types/cobros";
import { formatoCop } from "@/utils/dinero";
import { fechaHora } from "@/utils/fechas";
import { idConocido, opcion, texto } from "@/utils/filtros-url";
import { plural } from "@/utils/texto";

const CLASES = [
  { value: "todos", label: "Todos" },
  { value: "venta", label: "Ventas" },
  { value: "prestamo", label: "Préstamos" },
] as const;
const ARCHIVADOS = { value: "archivados", label: "Archivados" } as const;

const CAMPOS = {
  buscar: texto,
  tipo: opcion("todos", {
    todos: "todos",
    venta: "ventas",
    prestamo: "prestamos",
    archivados: "archivados",
  }),
  categoria: texto,
};

/** Todos los listados, o solo los de una clase. */
export function DirectorioListados({ clase }: { clase?: ClaseListado }) {
  const { negocio } = useNegocio();
  const { abrir } = useCifra();
  const { data: resumen } = useResumen();
  const { filtros, cambiar, paginaUrl } = useFiltros(CAMPOS);
  const { buscar: q, tipo } = filtros;
  const categoriaId = idConocido(negocio.categorias, filtros.categoria);
  const [busqueda, setBusqueda] = useBusqueda(q, cambiar);
  // En la pantalla de una sola clase, solo se elige entre activos y archivados.
  const filtro = clase && tipo !== "archivados" ? clase : tipo;
  const soloPrestamos = clase === "prestamo";
  const nuevo = () => abrir({ tipo: "nuevo-listado", clase });

  const hayArchivados = clase
    ? Boolean(resumen?.[clase].archivados)
    : Boolean(resumen && resumen.venta.archivados + resumen.prestamo.archivados);
  const opciones = clase
    ? [{ value: clase, label: "Activos" }, ARCHIVADOS]
    : hayArchivados
      ? [...CLASES, ARCHIVADOS]
      : CLASES;
  const consulta = useListados({
    q: q || undefined,
    clase: clase ?? (filtro === "venta" || filtro === "prestamo" ? filtro : undefined),
    estado: filtro === "archivados" ? "archivados" : "activos",
    categoriaId: categoriaId || undefined,
    porPagina: 24,
  });
  const filtrado = Boolean(q || categoriaId);
  const totales = resumen?.[clase ?? "venta"];
  const abiertos = clase
    ? totales?.listados
    : resumen && resumen.venta.listados + resumen.prestamo.listados;
  const ambito = soloPrestamos ? "préstamos" : "ventas";

  return (
    <>
      <PageHeader
        kicker={soloPrestamos ? undefined : "Mi espacio de trabajo"}
        title={soloPrestamos ? "Préstamos" : "Mis listados"}
        description={
          soloPrestamos
            ? "Controla cuánto prestaste, cuánto te han abonado y quién te debe."
            : "Crea listados de ventas o préstamos y gestiona los cobros desde aquí."
        }
        back={soloPrestamos ? { href: "/listados", label: "Todos los listados" } : undefined}
        actions={
          <Button variant="primary" icon="plus" className="lg:hidden" onClick={nuevo}>
            Nuevo listado
          </Button>
        }
      />
      {!soloPrestamos && <Portada />}
      <StatCards
        stats={[
          {
            label: "Listados",
            value: abiertos ?? "…",
            icon: soloPrestamos ? "coins" : "folder",
          },
          {
            label: `Por cobrar en ${ambito}`,
            value: totales ? formatoCop(totales.debe) : "…",
            icon: "wallet",
          },
          {
            label: `Por confirmar en ${ambito}`,
            value: totales ? formatoCop(totales.sinEntregar + totales.porConfirmar) : "…",
            icon: "box",
          },
        ]}
      />
      <section aria-labelledby="titulo-directorio" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2
              id="titulo-directorio"
              className="font-display text-[25px] leading-tight font-semibold tracking-tight"
            >
              {soloPrestamos ? "Listados de préstamos" : "Todos los listados"}
            </h2>
            <p className="mt-1 text-sm text-subtle">
              {consulta.data ? plural(consulta.total, "listado") : "Cargando…"}
            </p>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            {negocio.categorias.length > 0 && (
              <Select
                aria-label="Categoría"
                className="max-w-[42%] text-sm sm:w-44 sm:max-w-none"
                value={categoriaId}
                onChange={(evento) => cambiar({ categoria: evento.target.value })}
              >
                <option value="">Todas las categorías</option>
                {negocio.categorias.map(({ id, nombre }) => (
                  <option key={id} value={id}>
                    {nombre}
                  </option>
                ))}
              </Select>
            )}
            <div className="min-w-0 flex-1 sm:w-[238px]">
              <SearchField
                value={busqueda}
                onValue={setBusqueda}
                label="Buscar listados"
                placeholder="Buscar listado"
              />
            </div>
          </div>
        </div>
        {(!clase || hayArchivados || filtro === "archivados") && (
          <FilterChips
            variant="outline"
            label="Tipo de listado"
            options={opciones}
            value={filtro}
            onChange={(nuevo) => cambiar({ tipo: nuevo === clase ? "todos" : nuevo })}
          />
        )}
        <ListaProgresiva
          consulta={consulta}
          paginaUrl={paginaUrl}
          esqueleto={<EsqueletoTarjetas />}
          vacio={
            <div className="rounded-[24px] border border-line bg-paper shadow-card">
              <EmptyState
                icon="folder"
                title={
                  filtrado
                    ? "No hay listados que coincidan"
                    : filtro === "archivados"
                      ? "No hay listados archivados"
                      : "Aún no hay listados"
                }
                description={
                  filtrado
                    ? "Prueba otro nombre o categoría, o crea un listado."
                    : filtro === "archivados"
                      ? "Aquí aparecerán los que archives desde sus opciones."
                      : "Crea un listado para empezar a registrar cobros."
                }
              >
                {filtro !== "archivados" && (
                  <Button variant="primary" icon="plus" onClick={nuevo}>
                    Nuevo listado
                  </Button>
                )}
              </EmptyState>
            </div>
          }
        >
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {consulta.filas.map((listado, indice) => (
              <li key={listado.id} className="min-w-0">
                <TarjetaListado
                  listado={listado}
                  categoria={
                    negocio.categorias.find(({ id }) => id === listado.categoriaId)?.nombre
                  }
                  tono={indice % 2 ? "bg-vanilla text-plum" : "bg-rosewash text-berry"}
                />
              </li>
            ))}
          </ul>
        </ListaProgresiva>
      </section>
    </>
  );
}

function EsqueletoTarjetas() {
  return (
    <div
      role="status"
      aria-label="Cargando"
      className="grid animate-pulse gap-3 sm:grid-cols-2 xl:grid-cols-3"
    >
      {[1, 2, 3].map((caja) => (
        <div key={caja} className="h-44 rounded-[24px] bg-line/60" />
      ))}
    </div>
  );
}

function TarjetaListado({
  listado,
  categoria,
  tono,
}: {
  listado: ListadoConResumen;
  categoria?: string;
  tono: string;
}) {
  const { personas, total, pagado } = listado.resumen;
  const esPrestamo = listado.clase === "prestamo";
  return (
    <Link
      href={rutaListado(listado.id)}
      className="group grid h-full gap-3 rounded-[24px] border border-line bg-paper p-4 shadow-card transition-[box-shadow,transform] hover:shadow-float active:scale-[.99] motion-safe:hover:-translate-y-0.5"
    >
      <span className="flex items-start gap-3">
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-[15px] ${esPrestamo ? "bg-[#f5e8f5] text-plum" : tono}`}
        >
          <Icon name={esPrestamo ? "coins" : "folder"} />
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block text-base break-words">{listado.nombre}</strong>
          <span className="mt-1 block text-sm text-subtle">{fechaHora(listado.creadoEn)}</span>
        </span>
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-canvas text-berry transition-transform motion-safe:group-hover:translate-x-0.5">
          <Icon name="chevron" size={16} />
        </span>
      </span>
      <span className="flex flex-wrap justify-between gap-1 border-t border-line pt-2">
        <span className="text-sm text-subtle">
          {plural(personas, "persona")} · {esPrestamo ? "Préstamos" : "Ventas"}
          {categoria && ` · ${categoria}`}
          {listado.archivadoEn && " · Archivado"}
        </span>
        <strong className="text-sm break-words text-berry">{formatoCop(total)}</strong>
      </span>
      <Progress paid={pagado} total={total} />
    </Link>
  );
}

function Portada() {
  return (
    <section className="relative isolate grid min-h-[174px] grid-cols-[minmax(0,1fr)_minmax(100px,.65fr)] items-center overflow-hidden rounded-[26px] border border-[#f5d8d1] bg-linear-to-br from-vanilla via-[#ffeadc] to-petal py-4 pr-2 pl-4 shadow-card sm:min-h-[210px] sm:gap-4 sm:rounded-[32px] sm:py-0 sm:pr-10 sm:pl-8">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -bottom-34 -z-10 size-72 rounded-full border border-white/75 sm:size-100"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -bottom-25 -z-10 size-52 rounded-full border border-white/75 sm:size-80"
      />
      <div className="min-w-0 py-1 sm:py-5">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-[#9c355f]/15 bg-paper/55 px-2.5 py-1 text-xs font-extrabold tracking-[.04em] text-berry sm:text-sm">
          <Icon name="sparkle" size={13} /> Cuaderno de cobros
        </p>
        <h2 className="my-2 font-display text-[clamp(1.7rem,4vw,3.35rem)] leading-[1.04] font-semibold tracking-[-.055em] text-plum-deep">
          Tus cobros,
          <br className="sm:hidden" /> <em className="font-medium text-berry">en orden.</em>
        </h2>
        <p className="max-w-[370px] text-sm leading-snug font-semibold text-subtle sm:text-base">
          Consulta qué te deben y dónde está el dinero.
        </p>
      </div>
      <div className="grid min-w-0 justify-items-end motion-safe:animate-notebook sm:justify-items-center">
        <NotebookArt />
      </div>
    </section>
  );
}
