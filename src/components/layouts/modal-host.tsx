"use client";

import { FormError, Formulario } from "@/components/ui/formulario";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { rutaListado } from "@/components/navigation/rutas";
import { Badge } from "@/components/ui/badge";
import { Button, SubmitButton } from "@/components/ui/button";
import { ErrorLectura, EsqueletoFilas } from "@/components/ui/lista-progresiva";
import { Modal } from "@/components/ui/modal";
import { api } from "@/config/api";
import { SIN_CANCELAR } from "@/hooks/cache";
import { useCobros } from "@/hooks/cobros";
import { useCifra, type VentanaModal, type VistaRegistro } from "@/hooks/use-cifra";
import { ProveedorDetalle, useDetalle, useListado, useNegocio } from "@/hooks/use-datos";
import { useEnvio } from "@/hooks/use-envio";
import { Buscador } from "@/modules/clientes/components/buscador";
import { FichaRegistro } from "@/modules/clientes/components/ficha-registro";
import { FormPersona } from "@/modules/clientes/components/form-persona";
import { HistorialRegistros } from "@/modules/clientes/components/historial-registros";
import { FormEntrega } from "@/modules/entregas/components/form-entrega";
import { FormArchivar } from "@/modules/listados/components/form-archivar";
import { FormDuplicar } from "@/modules/listados/components/form-duplicar";
import { FormListado } from "@/modules/listados/components/form-listado";
import { OpcionesListado } from "@/modules/listados/components/opciones-listado";
import { DetalleMovimiento } from "@/modules/movimientos/components/detalle-movimiento";
import { FormMovimiento } from "@/modules/movimientos/components/form-movimiento";
import {
  EliminarCategoria,
  FormCategoria,
  FormMetodo,
} from "@/modules/configuracion/components/formularios";
import { FormAnular } from "@/modules/pagos/components/form-anular";
import { FormCorregirPago } from "@/modules/pagos/components/form-corregir-pago";
import { FormPago } from "@/modules/pagos/components/form-pago";
import { FormResponsable } from "@/modules/responsables/components/form-responsable";
import type { ConsultaDetalle, Detalle, ListadoConResumen } from "@/types/api";
import { saldoConCobros } from "@/utils/cobros";
import { nombrePersona, saldoRegistro } from "@/utils/saldos";

// Menos frecuentes, y algunas traen código pesado: se descargan al abrirlas.
const cargando = () => <EsqueletoFilas filas={3} />;
const FormImportar = dynamic(
  () => import("@/modules/listados/components/form-importar").then((m) => m.FormImportar),
  { loading: cargando },
);
const CompartirListado = dynamic(
  () => import("@/modules/listados/components/compartir-listado").then((m) => m.CompartirListado),
  { loading: cargando },
);
const ExportarListado = dynamic(
  () => import("@/modules/listados/components/exportar-listado").then((m) => m.ExportarListado),
  { loading: cargando },
);
const MensajeCobro = dynamic(
  () => import("@/modules/clientes/components/mensaje-cobro").then((m) => m.MensajeCobro),
  { loading: cargando },
);

const TITULOS_REGISTRO: Record<VistaRegistro, string> = {
  completo: "Pago completo",
  abono: "Registrar abono",
  historial: "Historial de la persona",
  editar: "Editar información",
  mensaje: "Mensaje de cobro",
};

const TITULOS_LISTADO = {
  "agregar-persona": "Agregar persona",
  importar: "Importar desde WhatsApp",
  opciones: "Opciones del listado",
  "editar-listado": "Editar listado",
  duplicar: "Duplicar listado",
  compartir: "Compartir por WhatsApp",
  exportar: "Exportar listado",
  archivar: "Archivar listado",
} as const;

function consultaDe(modal: VentanaModal): ConsultaDetalle | undefined {
  if (modal.tipo === "registro" || modal.tipo === "corregir-pago") {
    return { registroId: modal.registroId };
  }
  return modal.tipo === "perfil" ? { clienteId: modal.personaId } : undefined;
}

interface Props {
  modal: VentanaModal;
  instalar?: () => Promise<boolean>;
}

type Contenido = [titulo: string, cuerpo: ReactNode];

/** Muestra la ventana abierta. Las reglas y los datos viven en cada módulo. */
export function ModalHost({ modal, instalar }: Props) {
  const { negocio } = useNegocio();
  const { abrir, cerrar } = useCifra();
  const cobros = useCobros();
  const router = useRouter();
  const lecturaListado = useListado("listadoId" in modal ? modal.listadoId : undefined);
  const lecturaDetalle = useDetalle(consultaDe(modal));

  function contenido(): Contenido | null {
    switch (modal.tipo) {
      case "nuevo-listado":
        return [
          "Nuevo listado",
          <FormListado key="listado" claseInicial={modal.clase} onGuardado={irAlListado} />,
        ];
      case "cobrar":
        return [
          `Cobrar a ${modal.fila.cliente}`,
          <FormPago
            key={modal.fila.registroId}
            registroId={modal.fila.registroId}
            listadoId={modal.fila.listadoId}
            cliente={modal.fila.cliente}
            saldo={saldoConCobros(cobros, modal.fila.registroId, modal.fila.debe)}
            modo="cobrar"
            onGuardado={cerrar}
          />,
        ];
      case "entrega":
        return [
          "Entrega y recepción",
          <FormEntrega
            key="entrega"
            registroIds={modal.registroIds}
            cobradorId={modal.cobradorId}
            onGuardado={() =>
              modal.volverA ? abrir({ tipo: "registro", registroId: modal.volverA }) : cerrar()
            }
          />,
        ];
      case "buscar":
        return ["Buscar en Cifra", <Buscador key="buscar" consultaInicial={modal.consulta} />];
      case "movimiento":
        return [
          "Detalle del movimiento",
          <DetalleMovimiento key={modal.movimiento.id} movimiento={modal.movimiento} />,
        ];
      case "nuevo-movimiento":
        return [
          modal.clase === "gasto" ? "Registrar gasto" : "Ingreso adicional",
          <FormMovimiento key={modal.clase} tipo={modal.clase} onGuardado={cerrar} />,
        ];
      case "responsable": {
        const responsable = negocio.responsables.find(({ id }) => id === modal.responsableId);
        return [
          responsable ? "Editar responsable" : "Agregar responsable",
          <FormResponsable key={responsable?.id} responsable={responsable} onGuardado={cerrar} />,
        ];
      }
      case "metodo":
        return [
          modal.metodo ? "Editar método de pago" : "Nuevo método de pago",
          <FormMetodo key={modal.metodo?.id} metodo={modal.metodo} onGuardado={cerrar} />,
        ];
      case "categoria":
        return [
          modal.categoria ? "Editar categoría" : "Nueva categoría",
          <FormCategoria
            key={modal.categoria?.id}
            categoria={modal.categoria}
            onGuardado={cerrar}
          />,
        ];
      case "eliminar-categoria":
        return [
          "Eliminar categoría",
          <EliminarCategoria key="eliminar" categoria={modal.categoria} onGuardado={cerrar} />,
        ];
      case "anular":
        return [
          modal.que === "entrega" ? "Anular entrega" : "Anular movimiento",
          <FormAnular key={modal.id} que={modal.que} id={modal.id} onGuardado={cerrar} />,
        ];
      case "instalar":
        return ["Instalar Cifra", <Instalar key="instalar" instalar={instalar} />];
      case "reiniciar":
        return ["Restaurar datos de ejemplo", <Reiniciar key="reiniciar" />];
      case "registro":
      case "perfil":
      case "corregir-pago": {
        const { detalle, error, refetch } = lecturaDetalle;
        if (error && !detalle) {
          return [
            "No disponible",
            <ErrorLectura key="error" error={error} onReintentar={() => void refetch()} />,
          ];
        }
        if (!detalle) return ["Cargando…", <EsqueletoFilas key="espera" filas={3} />];
        const parte = conDetalle(modal, detalle);
        return (
          parte && [
            parte[0],
            <ProveedorDetalle key="detalle" detalle={detalle}>
              {parte[1]}
            </ProveedorDetalle>,
          ]
        );
      }
      default: {
        const { data: listado, error, refetch } = lecturaListado;
        const titulo =
          modal.tipo === "archivar" && listado?.archivadoEn
            ? "Restaurar listado"
            : TITULOS_LISTADO[modal.tipo];
        if (listado) return [titulo, <div key={modal.tipo}>{delListado(modal.tipo, listado)}</div>];
        return [
          titulo,
          error ? (
            <ErrorLectura key="error" error={error} onReintentar={() => void refetch()} />
          ) : (
            <EsqueletoFilas key="espera" filas={3} />
          ),
        ];
      }
    }
  }

  function irAlListado({ id }: { id: string }) {
    cerrar();
    router.push(rutaListado(id));
  }

  function delListado(tipo: keyof typeof TITULOS_LISTADO, listado: ListadoConResumen) {
    switch (tipo) {
      case "agregar-persona":
        return <FormPersona listado={listado} onGuardado={cerrar} />;
      case "importar":
        return <FormImportar listado={listado} onGuardado={cerrar} />;
      case "opciones":
        return <OpcionesListado listado={listado} />;
      case "editar-listado":
        return <FormListado listado={listado} onGuardado={cerrar} />;
      case "duplicar":
        return <FormDuplicar listado={listado} onGuardado={irAlListado} />;
      case "compartir":
        return <CompartirListado listado={listado} />;
      case "exportar":
        return <ExportarListado listado={listado} />;
      case "archivar":
        return <FormArchivar listado={listado} onGuardado={cerrar} />;
    }
  }

  function conDetalle(
    ventana: Extract<VentanaModal, { tipo: "registro" | "perfil" | "corregir-pago" }>,
    detalle: Detalle,
  ): Contenido | null {
    if (ventana.tipo === "perfil") {
      const { consulta, personaId } = ventana;
      const { hasNextPage, isFetching, isFetchingNextPage, fetchNextPage } = lecturaDetalle;
      return [
        nombrePersona(detalle, personaId),
        <div key={personaId} className="grid gap-3">
          {consulta !== undefined && (
            <Button
              icon="back"
              className="justify-self-start"
              onClick={() => abrir({ tipo: "buscar", consulta })}
            >
              Volver a la búsqueda
            </Button>
          )}
          <HistorialRegistros
            onAbrir={({ id, listadoId }) => {
              router.push(rutaListado(listadoId));
              abrir({ tipo: "registro", registroId: id });
            }}
          />
          {hasNextPage && (
            <Button disabled={isFetching} onClick={() => void fetchNextPage(SIN_CANCELAR)}>
              {isFetchingNextPage ? "Cargando…" : "Ver más listados"}
            </Button>
          )}
        </div>,
      ];
    }

    const [registro] = detalle.registros;
    const [listado] = detalle.listados;
    if (!registro || !listado) return null;
    const volver = () => abrir({ tipo: "registro", registroId: registro.id });

    if (ventana.tipo === "corregir-pago") {
      const pago = registro.pagos.find(({ id }) => id === ventana.pagoId);
      if (!pago) return null;
      return [
        "Corregir pago",
        <FormCorregirPago
          key={pago.id}
          pago={pago}
          registro={registro}
          onGuardado={() =>
            abrir({ tipo: "registro", registroId: registro.id, vista: "historial" })
          }
        />,
      ];
    }

    const { vista } = ventana;
    if (!vista) {
      return [
        nombrePersona(detalle, registro.personaId),
        <div key={registro.id} className="grid gap-3">
          <p>
            <Badge tone="brand">{listado.nombre}</Badge>
          </p>
          <FichaRegistro registro={registro} />
        </div>,
      ];
    }
    const pago = {
      registroId: registro.id,
      listadoId: listado.id,
      cliente: nombrePersona(detalle, registro.personaId),
      saldo: saldoConCobros(cobros, registro.id, saldoRegistro(registro)),
      onGuardado: volver,
    };
    const cuerpos: Record<VistaRegistro, ReactNode> = {
      completo: <FormPago key="completo" modo="completo" {...pago} />,
      abono: <FormPago key="abono" modo="abono" {...pago} />,
      historial: <HistorialRegistros />,
      editar: (
        <FormPersona
          listado={listado}
          registro={registro}
          nombreInicial={nombrePersona(detalle, registro.personaId)}
          onGuardado={volver}
        />
      ),
      mensaje: <MensajeCobro />,
    };
    return [
      TITULOS_REGISTRO[vista],
      <div key={vista} className="grid gap-3">
        <Button icon="back" className="justify-self-start" onClick={volver}>
          Volver a la persona
        </Button>
        {cuerpos[vista]}
      </div>,
    ];
  }

  const [titulo, cuerpo] = contenido() ?? [
    "No disponible",
    <p key="vacio" className="text-sm text-subtle">
      Esta información ya no está disponible.
    </p>,
  ];
  return (
    <Modal title={titulo} onClose={cerrar}>
      {cuerpo}
    </Modal>
  );
}

function Instalar({ instalar }: Pick<Props, "instalar">) {
  const { cerrar } = useCifra();
  const [descartada, setDescartada] = useState(false);
  return (
    <div className="grid gap-3 text-sm text-subtle">
      <p>Añade Cifra a tu pantalla de inicio para abrirla como una aplicación.</p>
      <p>
        <strong className="text-ink">iPhone:</strong> en Safari, toca Compartir y luego «Añadir a
        pantalla de inicio».
      </p>
      <p>
        <strong className="text-ink">Android:</strong> en Chrome, abre el menú y elige «Instalar
        aplicación» o «Añadir a pantalla de inicio».
      </p>
      {instalar && !descartada && (
        <Button
          variant="primary"
          icon="phone"
          onClick={async () => {
            if (await instalar()) cerrar();
            else setDescartada(true);
          }}
        >
          Instalar ahora
        </Button>
      )}
    </div>
  );
}

function Reiniciar() {
  const { ejecutar, cerrar } = useCifra();
  const { error, pendiente, enviar } = useEnvio();
  return (
    <Formulario
      error={error}
      className="grid gap-3"
      onSubmit={(evento) => {
        evento.preventDefault();
        const { reiniciarDatos } = api;
        if (reiniciarDatos)
          void enviar(() =>
            ejecutar(reiniciarDatos, {
              mensaje: "Datos de ejemplo restaurados.",
              cambio: "todo",
              alTerminar: cerrar,
            }),
          );
      }}
    >
      <p className="text-sm text-subtle">
        Se borrarán los listados, los pagos y los responsables que hayas creado en este navegador.
        Esta acción no se puede deshacer.
      </p>
      <FormError error={error} />
      <div className="grid grid-cols-2 gap-2">
        <Button data-initial onClick={cerrar}>
          Cancelar
        </Button>
        <SubmitButton pending={pendiente}>Restaurar</SubmitButton>
      </div>
    </Formulario>
  );
}
