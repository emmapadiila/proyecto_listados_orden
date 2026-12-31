"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { Suspense, useEffect, type ReactNode } from "react";
import { BottomNav } from "@/components/navigation/bottom-nav";
import { Brand } from "@/components/navigation/brand";
import { listadoDeRuta, tituloRuta } from "@/components/navigation/rutas";
import { Sidebar } from "@/components/navigation/sidebar";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Toast } from "@/components/ui/toast";
import { useCifra, useConsultaNegocio } from "@/hooks/use-cifra";
import { useListado } from "@/hooks/use-datos";
import { useInstalacion } from "@/hooks/use-instalacion";
import { CobrosFallidos } from "@/modules/pagos/components/cobros-fallidos";
import { mensajeDe } from "@/utils/errores";
import { responsableActivo } from "@/utils/saldos";

// Las ventanas se descargan aparte: no hacen falta para ver la primera pantalla.
const cargarVentanas = () => import("./modal-host");
const ModalHost = dynamic(() => cargarVentanas().then((modulo) => modulo.ModalHost), {
  ssr: false,
});

export function AppShell({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const { errorCarga, recargar, modal, abrir, cerrar, aviso, cerrarAviso } = useCifra();
  const { data: negocio, error, refetch } = useConsultaNegocio();
  const { instalada, instalar } = useInstalacion();
  const activo = negocio && responsableActivo(negocio);
  const { data: listado } = useListado(listadoDeRuta(ruta));
  const nuevoListado = () =>
    abrir({ tipo: "nuevo-listado", clase: ruta === "/prestamos" ? "prestamo" : undefined });

  // Se adelanta la descarga cuando el navegador queda libre: así la primera ventana abre al instante.
  useEffect(() => {
    const reloj = window.setTimeout(() => void cargarVentanas().catch(() => undefined), 1_500);
    return () => window.clearTimeout(reloj);
  }, []);

  useEffect(() => {
    const alPulsar = (evento: KeyboardEvent) => {
      const abierta = document.querySelector("dialog[open]");
      if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === "k" && !abierta) {
        evento.preventDefault();
        abrir({ tipo: "buscar" });
      }
    };
    window.addEventListener("keydown", alPulsar);
    window.addEventListener("popstate", cerrar);
    return () => {
      window.removeEventListener("keydown", alPulsar);
      window.removeEventListener("popstate", cerrar);
    };
  }, [abrir, cerrar]);

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <Sidebar
        activo={activo}
        onInstalar={instalada ? undefined : () => abrir({ tipo: "instalar" })}
      />
      <div className="lg:ml-[218px] xl:ml-[232px]">
        <header className="border-b border-line bg-paper pt-[env(safe-area-inset-top)]">
          <div className="mx-auto flex h-[64px] max-w-[1450px] items-center justify-between gap-3 px-4 sm:px-7 lg:h-[70px] xl:px-9">
            <div className="lg:hidden">
              <Brand />
            </div>
            <div className="hidden min-w-0 items-center gap-2 text-sm font-semibold text-subtle lg:flex">
              <span className="truncate">{negocio?.nombre ?? "Mi negocio"}</span>{" "}
              <Icon name="chevron" size={15} />
              <span className="truncate font-bold text-ink">{tituloRuta(ruta)}</span>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <Button
                icon="search"
                disabled={!negocio}
                onClick={() => abrir({ tipo: "buscar" })}
                aria-label="Buscar personas y movimientos"
                className="w-11 px-0 lg:w-[195px] lg:justify-start lg:px-3"
              >
                <span className="hidden lg:inline">Buscar en Cifra</span>
              </Button>
              <Button
                variant="primary"
                icon="plus"
                disabled={!negocio}
                onClick={nuevoListado}
                className="max-lg:hidden"
              >
                Nuevo listado
              </Button>
              <Link
                href="/perfil"
                aria-label="Perfil y configuración"
                className="rounded-full lg:hidden"
              >
                <Avatar
                  name={activo?.nombre ?? ""}
                  className="size-11 rounded-full bg-rosewash text-sm text-berry"
                />
              </Link>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1450px] px-4 pt-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-7 sm:pt-7 lg:pb-8 xl:px-9">
          {negocio ? (
            <div key={ruta} className="animate-screen space-y-4 sm:space-y-5">
              {errorCarga && (
                <div className="flex flex-wrap items-center gap-2">
                  <Notice tone="warn" role="status">
                    Puede que estos datos no estén al día. {errorCarga}
                  </Notice>
                  <Button onClick={() => void recargar()}>Actualizar</Button>
                </div>
              )}
              <CobrosFallidos />
              {/* Las listas leen sus filtros de la dirección, que no se conoce al compilar. */}
              <Suspense fallback={<Esqueleto />}>{children}</Suspense>
            </div>
          ) : error ? (
            <EmptyState
              icon="info"
              title="No se pudieron cargar los datos"
              description={mensajeDe(error)}
            >
              <Button onClick={() => void refetch()}>Reintentar</Button>
            </EmptyState>
          ) : (
            <Esqueleto />
          )}
        </main>
      </div>
      <BottomNav
        accion={
          listado && !listado.archivadoEn
            ? {
                label: "Agregar persona al listado",
                onClick: () => abrir({ tipo: "agregar-persona", listadoId: listado.id }),
              }
            : { label: "Nuevo listado", onClick: nuevoListado }
        }
      />
      {negocio && modal && <ModalHost modal={modal} instalar={instalar} />}
      <Toast aviso={aviso} onClose={cerrarAviso} />
    </div>
  );
}

function Esqueleto() {
  return (
    <div role="status" aria-label="Cargando" className="animate-pulse space-y-5">
      <div className="h-24 max-w-sm rounded-[18px] bg-line/60" />
      <div className="h-[190px] rounded-[26px] bg-line/60" />
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {[1, 2, 3].map((caja) => (
          <div key={caja} className="h-24 rounded-[18px] bg-line/60" />
        ))}
      </div>
      <div className="h-56 rounded-[24px] bg-line/60" />
    </div>
  );
}
