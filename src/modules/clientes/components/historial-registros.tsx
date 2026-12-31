"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useCifra } from "@/hooks/use-cifra";
import { useEspacio } from "@/hooks/use-datos";
import type { Entrega, Espacio, Registro } from "@/types/cobros";
import { formatoCop } from "@/utils/dinero";
import { fechaHora } from "@/utils/fechas";
import { medidaProducto } from "@/utils/peso";
import { esAdministrador, nombreResponsable, resumir, sumarPartidas } from "@/utils/saldos";
import { plural } from "@/utils/texto";
import { MensajeCobro } from "./mensaje-cobro";

interface Suceso {
  id: string;
  fecha: string;
  titulo: string;
  monto?: number;
  nota: string;
  /** Presente en los pagos, que un administrador puede corregir. */
  pagoId?: string;
}

/** Un monto negativo solo sale de un ajuste sobre dinero ya confirmado. */
const descripcionTraslado = (
  id: string,
  fecha: string,
  titulo: string,
  monto: number,
  nota: string,
): Suceso => ({ id, fecha, titulo: monto < 0 ? "Ajuste de recepción" : titulo, monto, nota });

/** Compras, pagos, ediciones y entregas de un registro, de lo más reciente a lo más antiguo. */
function sucesosDe(registro: Registro, espacio: Espacio): Suceso[] {
  const quien = (id: string) => nombreResponsable(espacio, id);
  const traslados = (
    lista: Pick<Entrega, "id" | "fecha" | "autorId" | "partidas">[],
    titulo: string,
  ) =>
    lista.flatMap(({ id, fecha, autorId, partidas }): Suceso[] => {
      const propias = partidas.filter(({ registroId }) => registroId === registro.id);
      return propias.length
        ? [descripcionTraslado(id, fecha, titulo, sumarPartidas(propias), quien(autorId))]
        : [];
    });

  return [
    ...registro.productos.map((producto): Suceso => {
      const medida = medidaProducto(producto);
      return {
        id: producto.id,
        fecha: producto.fecha,
        titulo: producto.concepto,
        monto: producto.monto,
        nota: `${medida ? `${medida} · ` : ""}Registró ${quien(producto.registradoPor)}`,
      };
    }),
    ...registro.pagos.map((pago): Suceso => {
      const despues = pago.fecha === pago.registradoEn ? "" : ` el ${fechaHora(pago.registradoEn)}`;
      return {
        id: pago.id,
        fecha: pago.fecha,
        titulo: `${pago.tipo === "abono" ? "Abono" : "Pago"} · ${pago.metodo}`,
        monto: pago.monto,
        pagoId: pago.id,
        nota: `Recibió ${quien(pago.receptorId)} · Registró ${quien(pago.registradoPor)}${despues}`,
      };
    }),
    ...registro.cambios.map(({ id, fecha, texto, autorId }): Suceso => ({
      id,
      fecha,
      titulo: "Edición",
      nota: `${texto} · ${quien(autorId)}`,
    })),
    ...traslados(espacio.entregas, "Entrega reportada"),
    ...traslados(espacio.confirmaciones, "Recepción confirmada"),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export function HistorialRegistros({ onAbrir }: { onAbrir?: (registro: Registro) => void }) {
  const { espacio, dinero, activo } = useEspacio();
  const { abrir } = useCifra();
  const [conMensaje, setConMensaje] = useState(false);
  const { registros, cliente } = espacio;
  // Al consultar a una persona, los totales incluyen los listados que aún no se han leído.
  const { total, pagado: pagadoTotal, debe: debeTotal } = cliente ?? resumir(registros, dinero);
  return (
    <div className="grid gap-3">
      <div className="rounded-xl bg-canvas p-3 text-sm">
        <p>
          Pendiente en {plural(cliente?.registros ?? registros.length, "listado")}:{" "}
          <strong>{formatoCop(debeTotal)}</strong>
        </p>
        <p className="text-subtle">
          Total {formatoCop(total)} · Pagó {formatoCop(pagadoTotal)}
        </p>
      </div>
      {cliente && debeTotal > 0 && (
        <Button
          icon="message"
          aria-expanded={conMensaje}
          onClick={() => setConMensaje(!conMensaje)}
        >
          {conMensaje ? "Ocultar mensaje" : "Mensaje de cobro"}
        </Button>
      )}
      {conMensaje && <MensajeCobro key={registros.length} />}
      {registros.map((registro) => {
        const listado = espacio.listados.find(({ id }) => id === registro.listadoId);
        const { pagado, debe } = resumir([registro], dinero);
        return (
          <Card key={registro.id} className="p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-extrabold break-words">{listado?.nombre ?? "Listado"}</h3>
                <p className="text-sm text-subtle">
                  {listado?.clase === "prestamo" ? "Préstamo" : "Venta"} · Pagó {formatoCop(pagado)}{" "}
                  · Debe {formatoCop(debe)}
                </p>
              </div>
              {onAbrir && (
                <Button icon="folder" onClick={() => onAbrir(registro)}>
                  Abrir listado
                </Button>
              )}
            </div>
            <ul className="mt-2 divide-y divide-line border-t border-line">
              {sucesosDe(registro, espacio).map(({ id, fecha, titulo, monto, nota, pagoId }) => (
                <li key={id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 py-2 text-sm">
                  <strong className="break-words">{titulo}</strong>
                  <strong>{monto !== undefined && formatoCop(monto)}</strong>
                  <span className="col-span-2 break-words text-subtle">
                    {fechaHora(fecha)} · {nota}
                  </span>
                  {pagoId && esAdministrador(activo) && (
                    <button
                      type="button"
                      className="col-span-2 min-h-11 justify-self-start rounded-lg font-extrabold text-berry"
                      onClick={() =>
                        abrir({ tipo: "corregir-pago", registroId: registro.id, pagoId })
                      }
                    >
                      Corregir este pago
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
