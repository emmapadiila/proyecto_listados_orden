"use client";

import { FormError } from "@/components/ui/formulario";
import Link from "next/link";
import { AccesosCobros } from "@/components/shared/accesos-cobros";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { api, ES_DEMO } from "@/config/api";
import { useCifra } from "@/hooks/use-cifra";
import { useNegocio } from "@/hooks/use-datos";
import { useEnvio } from "@/hooks/use-envio";
import { SesionPerfil } from "@/modules/sesion/components/sesion-perfil";
import { estaActivo } from "@/utils/saldos";

const AJUSTES = [
  {
    href: "/configuracion",
    label: "Configuración",
    detalle: "Negocio, métodos de pago y categorías",
    icon: "settings",
    soloAdmin: false,
  },
  {
    href: "/auditoria",
    label: "Auditoría",
    detalle: "Quién hizo cada cambio y cuándo",
    icon: "shield",
    soloAdmin: true,
  },
] as const;

export function Perfil() {
  const { negocio, activo, esAdmin } = useNegocio();
  const { abrir, ejecutar } = useCifra();
  const { error, pendiente, enviar } = useEnvio();
  const { activarResponsable } = api;

  return (
    <>
      <PageHeader
        title="Tu espacio"
        description={`${negocio.nombre} · responsables, preferencias y herramientas.`}
      />
      <AccesosCobros />
      <nav
        aria-label="Administración"
        className="divide-y divide-line overflow-hidden rounded-[18px] border border-line bg-paper shadow-card sm:grid sm:grid-cols-2 sm:divide-x sm:divide-y-0"
      >
        {AJUSTES.filter(({ soloAdmin }) => esAdmin || !soloAdmin).map((ajuste) => (
          <Link
            key={ajuste.href}
            href={ajuste.href}
            className="flex min-h-[62px] items-center gap-3 px-3 py-2.5 transition-colors hover:bg-rosewash/45 sm:px-4"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-rosewash text-berry">
              <Icon name={ajuste.icon} size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block text-sm">{ajuste.label}</strong>
              <span className="block text-sm text-subtle">{ajuste.detalle}</span>
            </span>
            <span className="text-subtle">
              <Icon name="chevron" size={16} />
            </span>
          </Link>
        ))}
      </nav>
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card className="grid gap-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle
              title="Responsables"
              description={
                activarResponsable
                  ? "Cambia el perfil activo para registrar cobros o confirmar recepciones."
                  : "Quiénes cobran y quiénes confirman el dinero en este negocio."
              }
            />
            {esAdmin && (
              <Button variant="primary" icon="plus" onClick={() => abrir({ tipo: "responsable" })}>
                Agregar responsable
              </Button>
            )}
          </div>
          <FormError error={error} />
          <ul className="divide-y divide-line">
            {negocio.responsables.map((responsable) => (
              <li key={responsable.id} className="flex flex-wrap items-center gap-2 py-2">
                <Avatar
                  name={responsable.nombre}
                  className={`size-10 rounded-xl text-sm ${responsable.rol === "Administrador" ? "bg-rosewash text-berry" : "bg-vanilla text-plum"}`}
                />
                <span className="min-w-0 flex-1">
                  <strong className="block text-sm break-words">{responsable.nombre}</strong>
                  <span className="block text-sm break-words text-subtle">
                    {[responsable.rol, responsable.correo].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {responsable.id === activo.id ? (
                  <Badge tone="brand">{activarResponsable ? "Activo" : "Tú"}</Badge>
                ) : !estaActivo(responsable) ? (
                  <Badge tone="neutral">Inactivo</Badge>
                ) : (
                  activarResponsable && (
                    <Button
                      disabled={pendiente}
                      aria-label={`Activar a ${responsable.nombre}`}
                      onClick={() =>
                        void enviar(() =>
                          ejecutar(() => activarResponsable(responsable.id), {
                            mensaje: `Ahora usas el perfil de ${responsable.nombre}.`,
                            cambio: "todo",
                          }),
                        )
                      }
                    >
                      Activar
                    </Button>
                  )
                )}
                {esAdmin && (
                  <Button
                    icon="edit"
                    className="w-11 px-0"
                    aria-label={`Editar a ${responsable.nombre}`}
                    onClick={() => abrir({ tipo: "responsable", responsableId: responsable.id })}
                  />
                )}
              </li>
            ))}
          </ul>
        </Card>
        <Card className="grid gap-4 p-4 sm:p-5">
          <CardTitle
            title="Cifra en tu dispositivo"
            description={
              ES_DEMO
                ? "Demostración: los datos son de ejemplo y solo se guardan en este navegador. No hay cuentas reales ni sincronización entre dispositivos."
                : "Instala Cifra para abrirla desde tu pantalla de inicio. Tus datos no se guardan en este dispositivo: necesitas conexión."
            }
          />
          <div className="flex flex-wrap gap-2">
            <Button icon="phone" onClick={() => abrir({ tipo: "instalar" })}>
              Instalar app
            </Button>
            {api.reiniciarDatos && (
              <Button icon="history" onClick={() => abrir({ tipo: "reiniciar" })}>
                Restaurar datos de ejemplo
              </Button>
            )}
          </div>
          <SesionPerfil />
        </Card>
      </div>
    </>
  );
}
