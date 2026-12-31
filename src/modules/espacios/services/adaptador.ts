import type { Detalle, FilaCliente, Negocio } from "@/types/api";
import type { Cambio, Confirmacion, Listado, Pago, PartidaDinero, Producto } from "@/types/cobros";
import { describirAjuste, formatoCop } from "@/utils/dinero";
import { medidaProducto } from "@/utils/peso";
import type { DatosNegocio, DatosRegistros, FilaListado, Foto } from "../validations/respuestas";

export function describirCambio(antes: Foto, despues: Foto) {
  const detalle = antes.productos.map(({ concepto, monto, peso_oz, cantidad }) => {
    const medida = medidaProducto({
      pesoOz: peso_oz ?? undefined,
      cantidad: cantidad ?? undefined,
    });
    return `${concepto} (${formatoCop(monto)}${medida ? `, ${medida}` : ""})`;
  });
  const nombre = antes.cliente === despues.cliente ? "" : `${antes.cliente} → ${despues.cliente}. `;
  return `${nombre}Total: ${formatoCop(antes.total)} → ${formatoCop(despues.total)}. Antes: ${detalle.join("; ")}.`;
}

function agrupar<T, R>(filas: T[], clave: (fila: T) => string, convertir: (fila: T) => R) {
  const grupos = new Map<string, R[]>();
  for (const fila of filas) {
    const grupo = grupos.get(clave(fila));
    if (grupo) grupo.push(convertir(fila));
    else grupos.set(clave(fila), [convertir(fila)]);
  }
  return grupos;
}

export function aNegocio(datos: DatosNegocio, responsableActivoId: string): Negocio {
  const { espacio, responsables, categorias, metodos } = datos;
  return {
    id: espacio.id,
    nombre: espacio.nombre,
    moneda: espacio.moneda,
    precioLibra: espacio.precio_libra ?? undefined,
    metodoPredeterminadoId: espacio.metodo_predeterminado_id ?? undefined,
    notaCobro: espacio.nota_cobro ?? undefined,
    responsables: responsables.map((r) => ({
      id: r.id,
      nombre: r.nombre,
      rol: r.rol,
      activo: r.activo,
      correo: r.correo ?? undefined,
      tieneCuenta: r.usuario_id !== null,
    })),
    responsableActivoId,
    categorias,
    metodos,
  };
}

export const aListado = (l: FilaListado): Listado => ({
  id: l.id,
  nombre: l.nombre,
  clase: l.clase,
  precio: l.precio ?? undefined,
  unidad: l.unidad,
  creadoEn: l.creado_en,
  creadoPor: l.creado_por,
  categoriaId: l.categoria_id ?? undefined,
  archivadoEn: l.archivado_en ?? undefined,
});

const aCliente = (c: NonNullable<DatosRegistros["cliente"]>): FilaCliente => ({
  clienteId: c.cliente_id,
  nombre: c.nombre,
  registros: c.registros,
  total: c.total,
  pagado: c.pagado,
  debe: c.debe ?? 0,
});

/** Traduce las filas de PostgreSQL al contrato `Detalle`. */
export function aDetalle(datos: DatosRegistros): Detalle {
  const productos = agrupar(
    datos.productos,
    (p) => p.registro_id,
    (p): Producto => ({
      id: p.id,
      concepto: p.concepto,
      monto: p.monto,
      pesoOz: p.peso_oz ?? undefined,
      cantidad: p.cantidad ?? undefined,
      fecha: p.creado_en,
      registradoPor: p.registrado_por,
    }),
  );
  const cambios = agrupar(
    datos.cambios,
    (c) => c.registro_id,
    (c): Cambio => ({
      id: c.id,
      fecha: c.creado_en,
      autorId: c.autor_id,
      texto: describirCambio(c.antes, c.despues),
    }),
  );
  // Un pago corregido hasta cero deja de mostrarse, como uno anulado.
  const visibles = datos.pagos.filter(({ monto_neto }) => monto_neto);
  const pagos = agrupar(
    visibles,
    (p) => p.registro_id,
    (p): Pago => ({
      id: p.pago_id,
      tipo: p.tipo,
      monto: p.monto_neto,
      metodo: p.metodo,
      fecha: p.fecha,
      registradoEn: p.registrado_en,
      registradoPor: p.registrado_por,
      receptorId: p.receptor_id,
      rolReceptor: p.rol_receptor,
    }),
  );
  const registroDe = new Map(datos.pagos.map((p) => [p.pago_id, p.registro_id]));
  const aPartida = (p: { pago_id: string; monto: number }): PartidaDinero => ({
    registroId: registroDe.get(p.pago_id) ?? "",
    pagoId: p.pago_id,
    monto: p.monto,
  });
  const partidasEntrega = agrupar(datos.entrega_partidas, (p) => p.entrega_id, aPartida);

  // Los ajustes se muestran en el historial de la persona, con quién los hizo y por qué.
  for (const ajuste of datos.ajustes) {
    const registroId = registroDe.get(ajuste.pago_id);
    if (!registroId) continue;
    const cambio = {
      id: `${ajuste.id}:cambio`,
      fecha: ajuste.fecha,
      autorId: ajuste.registrado_por,
      texto: describirAjuste(ajuste.monto, ajuste.motivo),
    };
    cambios.set(registroId, [...(cambios.get(registroId) ?? []), cambio]);
  }

  // El contrato admite una entrega por confirmación: se separa una por cada entrega.
  const porConfirmacion = agrupar(
    datos.confirmacion_partidas,
    (p) => p.confirmacion_id,
    (p) => p,
  );
  const confirmaciones = datos.confirmaciones.flatMap((c): Confirmacion[] => {
    const porEntrega = agrupar(
      porConfirmacion.get(c.id) ?? [],
      (p) => p.entrega_id ?? "",
      aPartida,
    );
    return [...porEntrega].map(([entregaId, partidas]) => ({
      id: entregaId ? `${c.id}:${entregaId}` : c.id,
      entregaId: entregaId || undefined,
      fecha: c.fecha,
      autorId: c.registrado_por,
      partidas,
    }));
  });
  // Un ajuste sobre dinero que pasó por un cobrador se expresa como una confirmación con la
  // diferencia: así las cuentas de `utils/saldos.ts` dan lo mismo que PostgreSQL.
  const deCobrador = new Set(
    datos.pagos.filter((p) => p.rol_receptor === "Cobrador").map((p) => p.pago_id),
  );
  for (const ajuste of datos.ajustes) {
    if (!ajuste.efecto_confirmado || !deCobrador.has(ajuste.pago_id)) continue;
    confirmaciones.push({
      id: ajuste.id,
      fecha: ajuste.fecha,
      autorId: ajuste.registrado_por,
      partidas: [aPartida({ pago_id: ajuste.pago_id, monto: ajuste.efecto_confirmado })],
    });
  }

  return {
    total: datos.total,
    cliente: datos.cliente ? aCliente(datos.cliente) : undefined,
    listados: datos.listados.map(aListado),
    personas: datos.clientes,
    registros: datos.registros.map((r) => ({
      id: r.id,
      listadoId: r.listado_id,
      personaId: r.cliente_id,
      productos: productos.get(r.id) ?? [],
      pagos: pagos.get(r.id) ?? [],
      cambios: cambios.get(r.id) ?? [],
      fechaDevolucion: r.fecha_devolucion ?? undefined,
    })),
    entregas: datos.entregas.map((e) => ({
      id: e.id,
      fecha: e.fecha,
      autorId: e.registrado_por,
      partidas: partidasEntrega.get(e.id) ?? [],
    })),
    confirmaciones,
  };
}
