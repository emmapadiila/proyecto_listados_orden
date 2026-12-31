"use client";

import { EnviarMensaje } from "@/components/shared/enviar-mensaje";
import { Notice } from "@/components/ui/badge";
import { useEspacio, useNegocio } from "@/hooks/use-datos";
import { mensajeCobro } from "@/utils/mensajes";
import { nombrePersona, pagadoRegistro, saldoRegistro, totalRegistro } from "@/utils/saldos";

/** Mensaje con lo que debe la persona abierta: en un listado o en todos los suyos. */
export function MensajeCobro() {
  const { espacio } = useEspacio();
  const { negocio } = useNegocio();
  const { registros, listados, total } = espacio;
  const [primero] = registros;
  if (!primero) return null;

  const pendientes = registros.filter((registro) => saldoRegistro(registro) > 0);
  const cuentas = (pendientes.length ? pendientes : registros).map((registro) => {
    const listado = listados.find(({ id }) => id === registro.listadoId);
    return {
      listado: listado?.nombre ?? "Listado",
      clase: listado?.clase ?? ("venta" as const),
      total: totalRegistro(registro),
      pagado: pagadoRegistro(registro),
      debe: saldoRegistro(registro),
      // Un pago corregido a cero no se menciona.
      pagos: registro.pagos.filter(({ monto }) => monto > 0),
    };
  });
  return (
    <div className="grid gap-3">
      {registros.length < total && (
        <Notice tone="warn">
          Solo incluye {registros.length} de {total} listados. Toca «Ver más listados» al final para
          incluir el resto.
        </Notice>
      )}
      <EnviarMensaje
        inicial={mensajeCobro({
          nombre: nombrePersona(espacio, primero.personaId),
          cuentas,
          negocio: negocio.nombre,
          nota: negocio.notaCobro,
        })}
      />
    </div>
  );
}
