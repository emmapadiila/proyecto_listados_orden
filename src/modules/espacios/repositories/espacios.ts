import "server-only";
import type { Contexto, Usuario } from "@/server/auth/contexto";
import { ejecutar, ejecutarJson } from "@/server/db/ejecutar";
import type { Json } from "@/types/database";
import type { CambioEspacio, DatosMetodo } from "../validations/esquemas";
import { respuestaNegocio, respuestaRegistros, respuestaResumen } from "../validations/respuestas";

export const leerNegocio = ({ db, espacioId }: Contexto) =>
  ejecutarJson(respuestaNegocio, () => db.rpc("datos_negocio", { p_espacio_id: espacioId }));

export const leerResumen = ({ db, espacioId }: Contexto) =>
  ejecutarJson(respuestaResumen, () => db.rpc("resumen_negocio", { p_espacio_id: espacioId }));

export const leerRegistros = (
  { db, espacioId }: Contexto,
  consulta: { registroId?: string; clienteId?: string },
  desde: number,
  limite: number,
) =>
  ejecutarJson(respuestaRegistros, () =>
    db.rpc("datos_registros", {
      p_espacio_id: espacioId,
      p_registro_id: consulta.registroId,
      p_cliente_id: consulta.clienteId,
      p_desde: desde,
      p_limite: limite,
    }),
  );

export const insertar = (
  { db }: Usuario,
  datos: { nombre: string; responsable: string },
  clave: string,
) =>
  ejecutar(() =>
    db.rpc("crear_espacio", {
      p_nombre: datos.nombre,
      p_nombre_responsable: datos.responsable,
      p_clave: clave,
    }),
  );

export const configurar = ({ db, espacioId }: Contexto, cambios: CambioEspacio) => {
  const { precioLibra, notaCobro, metodoPredeterminadoId, ...resto } = cambios;
  return ejecutar(() =>
    db.rpc("configurar_espacio", {
      p_espacio_id: espacioId,
      // JSON omite lo que no tiene valor: PostgreSQL solo cambia las claves presentes.
      p_cambios: {
        ...resto,
        precio_libra: precioLibra,
        nota_cobro: notaCobro,
        metodo_predeterminado_id: metodoPredeterminadoId,
      } as Json,
    }),
  );
};

export const guardarMetodo = ({ db, espacioId }: Contexto, datos: DatosMetodo, id?: string) =>
  ejecutar(() =>
    db.rpc("guardar_metodo", {
      p_espacio_id: espacioId,
      p_nombre: datos.nombre,
      p_activo: datos.activo,
      p_metodo_id: id,
    }),
  );
