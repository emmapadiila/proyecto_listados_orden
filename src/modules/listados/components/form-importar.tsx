"use client";

import { FormError, Formulario } from "@/components/ui/formulario";
import { useState } from "react";
import { Badge, type Tono } from "@/components/ui/badge";
import { Button, SubmitButton } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/fields";
import { Icon } from "@/components/ui/icon";
import { api } from "@/config/api";
import { useCifra } from "@/hooks/use-cifra";
import { useNegocio } from "@/hooks/use-datos";
import { useEnvio } from "@/hooks/use-envio";
import { SelectorResponsable } from "@/modules/responsables/components/selector-responsable";
import type { EstadoFila, RevisionImportacion } from "@/types/api";
import type { Listado } from "@/types/cobros";
import { formatoCop } from "@/utils/dinero";
import { medidaProducto } from "@/utils/peso";
import { mensajeDe } from "@/utils/errores";
import { metodoPorDefecto } from "@/utils/metodos";
import { plural } from "@/utils/texto";
import { revisar } from "@/validations/revisar";
import { datosImportacion, textoImportacion } from "../validations/esquemas";
import { esImportable } from "../validations/importacion";

const TONO: Record<EstadoFila, Tono> = {
  Nueva: "ok",
  Modificada: "warn",
  "Sin cambios": "neutral",
  Revisar: "danger",
  "Posible duplicado": "danger",
};

export function FormImportar({
  listado,
  onGuardado,
}: {
  listado: Listado;
  onGuardado: () => void;
}) {
  const { negocio, activo } = useNegocio();
  const { ejecutar } = useCifra();
  const { error, setError, pendiente, enviar } = useEnvio();
  const [texto, setTexto] = useState("");
  const [revision, setRevision] = useState<RevisionImportacion>();
  const [excluidas, setExcluidas] = useState(new Set<number>());
  const [receptorId, setReceptorId] = useState(activo.id);

  const comparar = () =>
    enviar(async () => {
      try {
        setRevision(await api.revisarImportacion(listado.id, texto));
        setExcluidas(new Set());
      } catch (fallo) {
        return mensajeDe(fallo);
      }
    });

  if (!revision) {
    return (
      <Formulario
        error={error}
        className="grid gap-3"
        onSubmit={(evento) => {
          evento.preventDefault();
          const pegado = revisar(textoImportacion, { texto });
          if (!pegado.ok) return setError(pegado);
          void comparar();
        }}
      >
        <p className="text-sm text-subtle">
          Pega una persona por línea. Usa ✅ para un pago completo, «abonó» para un pago parcial, o
          «lb» para el peso.
        </p>
        <Field label="Texto de WhatsApp">
          <Textarea
            name="texto"
            data-initial
            required
            rows={6}
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            placeholder={"Carlos — $50.000 ✅\nCristian — $41.500 — abonó $11.500\nDito — 2,5 lb"}
          />
        </Field>
        <FormError error={error} />
        <SubmitButton icon="eye" pending={pendiente} pendingLabel="Revisando…">
          Vista previa
        </SubmitButton>
      </Formulario>
    );
  }

  const { filas, ausentes } = revision;
  const sinMetodo = metodoPorDefecto(negocio, "Otro");
  const elegidas = filas.filter((fila) => esImportable(fila) && !excluidas.has(fila.indice));

  return (
    <Formulario
      error={error}
      className="grid gap-3"
      onSubmit={(evento) => {
        evento.preventDefault();
        const datos = revisar(datosImportacion, {
          receptorId,
          filas: elegidas.map(({ nombre, total, pagado, pesoOz, cantidad, metodo }) => ({
            nombre,
            total,
            pagado,
            pesoOz,
            cantidad,
            metodo: metodo ?? sinMetodo,
          })),
        });
        if (!datos.ok) return setError(datos);
        void enviar(() =>
          ejecutar(() => api.importarPersonas(listado.id, datos.datos), {
            mensaje: "Importación guardada.",
            cambio: "pago",
            alTerminar: onGuardado,
          }),
        ).then((guardada) => {
          // Quizá otra persona cambió el listado: se compara de nuevo antes de reintentar.
          if (!guardada) void api.revisarImportacion(listado.id, texto).then(setRevision, () => {});
        });
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-extrabold">
          {plural(filas.length, "línea revisada", "líneas revisadas")}
        </p>
        <Button
          icon="edit"
          onClick={() => {
            setRevision(undefined);
            setError(undefined);
          }}
        >
          Editar texto
        </Button>
      </div>
      <p className="text-sm text-subtle">
        Los abonos del texto son el acumulado pagado, no pagos adicionales. Ninguna persona se
        elimina automáticamente.
      </p>
      <ul className="divide-y divide-line rounded-xl border border-line">
        {filas.map((fila) => {
          const medida = medidaProducto(fila);
          return (
            <li key={fila.indice} className="flex min-w-0 gap-2 px-2 py-2">
              {esImportable(fila) && (
                <label className="grid size-11 shrink-0 place-items-center">
                  <input
                    type="checkbox"
                    aria-label={`Importar ${fila.nombre}`}
                    checked={!excluidas.has(fila.indice)}
                    onChange={() =>
                      setExcluidas((previas) => {
                        const nuevas = new Set(previas);
                        if (!nuevas.delete(fila.indice)) nuevas.add(fila.indice);
                        return nuevas;
                      })
                    }
                    className="size-5 accent-berry"
                  />
                </label>
              )}
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-1.5">
                  <strong className="text-sm break-words">
                    {fila.nombre || `Línea ${fila.indice + 1}`}
                  </strong>
                  <Badge tone={TONO[fila.estado]}>{fila.estado}</Badge>
                </p>
                <p className="text-sm break-words text-subtle">
                  {fila.nota ??
                    `${medida ? `${medida} · ` : ""}Total ${formatoCop(fila.total)} · Pagado ${formatoCop(fila.pagado)}`}
                </p>
                {fila.nota && <p className="text-sm break-words text-subtle">{fila.original}</p>}
              </div>
            </li>
          );
        })}
      </ul>
      {ausentes.length > 0 && (
        <details className="rounded-xl bg-canvas px-3 text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-bold">
            <Icon name="info" size={17} />
            {ausentes.length} no aparecen en el texto (se conservan)
          </summary>
          <p className="pb-3 break-words text-subtle">{ausentes.join(", ")}</p>
        </details>
      )}
      {elegidas.some(({ pagado }) => pagado > 0) && (
        <SelectorResponsable
          label="Quién recibió los pagos nuevos"
          value={receptorId}
          onValue={setReceptorId}
        />
      )}
      <FormError error={error} />
      <SubmitButton pending={pendiente} disabled={!elegidas.length}>
        Guardar {plural(elegidas.length, "registro")}
      </SubmitButton>
    </Formulario>
  );
}
