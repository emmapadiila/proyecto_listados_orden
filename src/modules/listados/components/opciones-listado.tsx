"use client";

import { Icon, type NombreIcono } from "@/components/ui/icon";
import { useCifra } from "@/hooks/use-cifra";
import { useNegocio } from "@/hooks/use-datos";
import type { Listado } from "@/types/cobros";

interface Opcion {
  tipo: "importar" | "exportar" | "editar-listado" | "duplicar" | "archivar";
  icon: NombreIcono;
  label: string;
  detalle: string;
}

/** Acciones menos frecuentes de un listado, para no llenar la pantalla de botones. */
export function OpcionesListado({ listado }: { listado: Listado }) {
  const { abrir } = useCifra();
  const { esAdmin } = useNegocio();
  const abierto = !listado.archivadoEn;
  const opciones: (Opcion | false)[] = [
    abierto && {
      tipo: "importar",
      icon: "paste",
      label: "Importar WhatsApp",
      detalle: "Pega un listado y revísalo antes de guardar",
    },
    {
      tipo: "exportar",
      icon: "download",
      label: "Exportar",
      detalle: "PDF para imprimir o Excel para hacer cuentas",
    },
    abierto && {
      tipo: "editar-listado",
      icon: "edit",
      label: "Editar listado",
      detalle: "Nombre, precio y categoría",
    },
    {
      tipo: "duplicar",
      icon: "copy",
      label: "Duplicar listado",
      detalle: "Empieza otro igual, sin compras ni deudas",
    },
    esAdmin && {
      tipo: "archivar",
      icon: "archive",
      label: abierto ? "Archivar listado" : "Restaurar listado",
      detalle: abierto
        ? "Lo quita de los activos sin borrar nada"
        : "Vuelve a los listados activos",
    },
  ];
  return (
    <ul className="divide-y divide-line">
      {opciones
        .filter((opcion) => opcion !== false)
        .map(({ tipo, icon, label, detalle }) => (
          <li key={tipo}>
            <button
              type="button"
              onClick={() => abrir({ tipo, listadoId: listado.id })}
              className="flex min-h-[62px] w-full items-center gap-3 rounded-lg px-1 py-2 text-left transition-colors hover:bg-rosewash/45"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-rosewash text-berry">
                <Icon name={icon} size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block text-sm">{label}</strong>
                <span className="block text-sm text-subtle">{detalle}</span>
              </span>
              <span className="text-subtle">
                <Icon name="chevron" size={16} />
              </span>
            </button>
          </li>
        ))}
    </ul>
  );
}
