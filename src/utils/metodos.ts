import type { Negocio } from "@/types/api";
import type { MetodoPago } from "@/types/cobros";

export const metodosActivos = ({ metodos }: Pick<Negocio, "metodos">) =>
  metodos.filter(({ activo }) => activo);

/** Nombre del método configurado para cobrar, si sigue activo. */
export const metodoPredeterminado = (
  negocio: Pick<Negocio, "metodos" | "metodoPredeterminadoId">,
): MetodoPago | undefined =>
  metodosActivos(negocio).find(({ id }) => id === negocio.metodoPredeterminadoId)?.nombre;

/** `preferido` si el negocio lo admite; si no, el predeterminado o el primero disponible. */
export function metodoPorDefecto(
  negocio: Pick<Negocio, "metodos" | "metodoPredeterminadoId">,
  preferido: MetodoPago,
): MetodoPago | undefined {
  const activos = metodosActivos(negocio);
  return (
    activos.find(({ nombre }) => nombre === preferido)?.nombre ??
    metodoPredeterminado(negocio) ??
    activos[0]?.nombre
  );
}
