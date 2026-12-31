"use client";

import { Icon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { FilaCliente } from "@/types/api";
import { formatoCop } from "@/utils/dinero";
import { plural } from "@/utils/texto";

export function ListaPersonas({
  filas,
  onAbrir,
}: {
  filas: FilaCliente[];
  onAbrir: (personaId: string) => void;
}) {
  return (
    <ul className="divide-y divide-line">
      {filas.map(({ clienteId: id, nombre, registros, pagado, debe }) => (
        <li key={id}>
          <button
            type="button"
            onClick={() => onAbrir(id)}
            className="flex min-h-[62px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-rosewash/45 sm:px-4"
          >
            <Avatar name={nombre} className="size-9 rounded-xl bg-rosewash text-xs text-berry" />
            <span className="min-w-0 flex-1">
              <strong className="block text-sm break-words">{nombre}</strong>
              <span className="text-sm text-subtle">
                {plural(registros, "listado")} · Pagó {formatoCop(pagado)}
              </span>
            </span>
            <Badge tone={debe ? "danger" : "ok"}>
              {debe ? `Debe ${formatoCop(debe)}` : "Al día"}
            </Badge>
            <span className="text-subtle">
              <Icon name="chevron" size={16} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
