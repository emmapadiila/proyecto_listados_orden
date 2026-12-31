"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useCifra } from "@/hooks/use-cifra";
import { useCobros } from "@/hooks/cobros";
import { formatoCop } from "@/utils/dinero";

/** Pagos que se mostraron y no se guardaron. Siguen aquí hasta que la persona decida qué hacer. */
export function CobrosFallidos({ registroId }: { registroId?: string }) {
  const { cobrar, descartarCobro, abrir } = useCifra();
  const cobros = useCobros();
  const guardando = cobros.some(({ estado }) => estado === "guardando");

  useEffect(() => {
    if (!guardando) return;
    // Cerrar ahora dejaría sin saber si el pago se guardó.
    const avisar = (evento: BeforeUnloadEvent) => evento.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [guardando]);

  const fallidos = cobros.filter(
    (cobro) => cobro.error && (!registroId || cobro.registroId === registroId),
  );
  if (!fallidos.length) return null;
  return (
    <ul className="grid gap-2">
      {fallidos.map((cobro) => (
        <li
          key={cobro.id}
          role="alert"
          className="grid gap-2 rounded-xl bg-danger-soft p-3 text-sm text-danger"
        >
          <p>
            <strong>
              No se guardó el pago de {formatoCop(cobro.monto)} de {cobro.cliente}.
            </strong>{" "}
            {cobro.error?.mensaje}
          </p>
          <div className="flex flex-wrap gap-2">
            {cobro.error?.reintentable ? (
              <Button onClick={() => cobrar(cobro)}>Reintentar</Button>
            ) : (
              <Button
                onClick={() => {
                  descartarCobro(cobro.id);
                  abrir({ tipo: "registro", registroId: cobro.registroId });
                }}
              >
                Revisar saldo
              </Button>
            )}
            <Button
              aria-label={`Descartar el pago de ${cobro.cliente}`}
              onClick={() => descartarCobro(cobro.id)}
            >
              Descartar
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
