"use client";

import { FormError } from "@/components/ui/formulario";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { api } from "@/config/api";
import { useCifra } from "@/hooks/use-cifra";
import { useNegocio } from "@/hooks/use-datos";
import { useEnvio } from "@/hooks/use-envio";
import type { ListadoConResumen } from "@/types/api";
import { mensajeDe } from "@/utils/errores";
import { reunirPaginas } from "@/utils/paginas";
import { nombreArchivo, type DatosExportacion } from "../exportacion/datos";

const FORMATOS = {
  pdf: {
    label: "PDF",
    detalle: "Para imprimir o enviar",
    crear: async (datos: DatosExportacion) => (await import("../exportacion/pdf")).crearPdf(datos),
  },
  xlsx: {
    label: "Excel",
    detalle: "Para revisar y sumar en una hoja",
    crear: async (datos: DatosExportacion) =>
      (await import("../exportacion/excel")).crearExcel(datos),
  },
};
type Formato = keyof typeof FORMATOS;

function descargar(archivo: File) {
  const enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(archivo);
  enlace.download = archivo.name;
  enlace.click();
  // Safari necesita la dirección un momento más.
  window.setTimeout(() => URL.revokeObjectURL(enlace.href), 60_000);
}

/** Crea el archivo en el dispositivo: los datos no pasan por ningún otro servicio. */
export function ExportarListado({ listado }: { listado: ListadoConResumen }) {
  const { avisar } = useCifra();
  const { negocio } = useNegocio();
  const { error, pendiente, enviar } = useEnvio();
  const [archivo, setArchivo] = useState<File>();
  const sePuedeCompartir =
    archivo && typeof navigator.canShare === "function" && navigator.canShare({ files: [archivo] });

  const exportar = (formato: Formato) =>
    enviar(async () => {
      try {
        const filas = await reunirPaginas((pagina) => api.listarRegistros(listado.id, pagina));
        // Los totales salen de las mismas filas que se imprimen.
        const suma = (campo: "total" | "pagado" | "debe") =>
          filas.reduce((acumulado, fila) => acumulado + fila[campo], 0);
        const blob = await FORMATOS[formato].crear({
          negocio: negocio.nombre,
          moneda: negocio.moneda,
          filas,
          listado: {
            ...listado,
            resumen: {
              ...listado.resumen,
              personas: filas.length,
              total: suma("total"),
              pagado: suma("pagado"),
              debe: suma("debe"),
            },
          },
        });
        const nuevo = new File([blob], nombreArchivo(listado.nombre, formato), { type: blob.type });
        setArchivo(nuevo);
        descargar(nuevo);
        avisar(`${FORMATOS[formato].label} descargado.`);
      } catch (fallo) {
        return mensajeDe(fallo);
      }
    });

  return (
    <div className="grid gap-3">
      <p className="text-sm text-subtle">
        Incluye a todas las personas de <strong className="text-ink">{listado.nombre}</strong> con
        sus compras, pagos y saldos.
      </p>
      <div className="grid grid-cols-2 gap-2" aria-busy={pendiente}>
        {(Object.keys(FORMATOS) as Formato[]).map((formato) => (
          <button
            key={formato}
            type="button"
            disabled={pendiente}
            onClick={() => void exportar(formato)}
            className="grid min-h-28 content-center justify-items-center gap-1 rounded-[18px] border border-line bg-paper p-3 text-center transition enabled:hover:bg-rosewash/45 enabled:active:scale-[.98] disabled:opacity-55"
          >
            <span className="grid size-10 place-items-center rounded-xl bg-rosewash text-berry">
              <Icon name="download" size={19} />
            </span>
            <strong className="text-sm">{FORMATOS[formato].label}</strong>
            <span className="text-sm leading-tight text-subtle">{FORMATOS[formato].detalle}</span>
          </button>
        ))}
      </div>
      {pendiente && (
        <p role="status" className="text-sm text-subtle">
          Preparando el archivo…
        </p>
      )}
      <FormError error={error} />
      {sePuedeCompartir && (
        <button
          type="button"
          onClick={() => void navigator.share({ files: [archivo] }).catch(() => undefined)}
          className="flex min-h-11 items-center justify-center gap-2 rounded-[14px] border border-line text-sm font-bold"
        >
          <Icon name="share" size={18} /> Compartir {archivo.name}
        </button>
      )}
    </div>
  );
}
