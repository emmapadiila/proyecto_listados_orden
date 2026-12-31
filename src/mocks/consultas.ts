/** Las lecturas del backend simulado. Devuelven lo mismo que las funciones de PostgreSQL. */
import { revisarImportacion } from "@/modules/listados/validations/importacion";
import type {
  Caja,
  ConsultaDetalle,
  CuentaCobrador,
  Detalle,
  DineroCobrador,
  EntradaAuditoria,
  FilaCliente,
  FilaPago,
  FilaRegistro,
  FiltroAuditoria,
  FiltroClientes,
  FiltroListados,
  FiltroMovimientos,
  FiltroPagos,
  FiltroRegistros,
  ListadoConResumen,
  Negocio,
  Pagina,
  PaginaClientes,
  PaginaPagos,
  Paginacion,
  ResumenClase,
  ResumenNegocio,
  RevisionImportacion,
  Traslado,
} from "@/types/api";
import type { ClaseListado, Listado, Movimiento, Registro } from "@/types/cobros";
import { leerCop } from "@/utils/dinero";
import { ErrorCifra } from "@/utils/errores";
import { diaColombia } from "@/utils/fechas";
import { reunirMovimientos } from "@/utils/movimientos";
import { pesoRegistro } from "@/utils/peso";
import {
  calcularEstadoDinero,
  esAdministrador,
  estaVencido,
  nombrePersona,
  nombreResponsable,
  pagadoRegistro,
  responsableActivo,
  resumir,
  saldoRegistro,
  sumarPartidas,
  totalRegistro,
  ubicarPago,
  type EstadoDinero,
} from "@/utils/saldos";
import { normalizar } from "@/utils/texto";
import { metodosDe, preferenciasDe, type EspacioDemo } from "./espacio-demo";

const sumar = (valores: number[]) => valores.reduce((suma, valor) => suma + valor, 0);
const comparar = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const contiene = (texto: string, q = "") => normalizar(texto).includes(normalizar(q));

function paginar<T>(todas: T[], { pagina = 1, porPagina = 50 }: Paginacion): Pagina<T> {
  const desde = (pagina - 1) * porPagina;
  return { filas: todas.slice(desde, desde + porPagina), total: todas.length, pagina, porPagina };
}

function buscar<T extends { id: string }>(lista: T[], id: string): T {
  const hallado = lista.find((otro) => otro.id === id);
  if (!hallado) throw new ErrorCifra("no_encontrado", "No existe o no tienes acceso.");
  return hallado;
}

export const negocio = (espacio: EspacioDemo): Negocio => ({
  id: "demo",
  nombre: espacio.nombre ?? "Mi negocio",
  ...preferenciasDe(espacio),
  responsables: espacio.responsables,
  responsableActivoId: responsableActivo(espacio).id,
  categorias: (espacio.categorias ?? []).toSorted((a, b) =>
    comparar(normalizar(a.nombre), normalizar(b.nombre)),
  ),
  metodos: metodosDe(espacio),
});

export function resumen(espacio: EspacioDemo): ResumenNegocio {
  const dinero = calcularEstadoDinero(espacio);
  const porClase = (clase: ClaseListado): ResumenClase => {
    const listados = espacio.listados.filter((listado) => listado.clase === clase);
    const ids = new Set(listados.map(({ id }) => id));
    const registros = espacio.registros.filter(({ listadoId }) => ids.has(listadoId));
    return {
      listados: listados.filter(({ archivadoEn }) => !archivadoEn).length,
      archivados: listados.filter(({ archivadoEn }) => archivadoEn).length,
      personas: registros.length,
      ...resumir(registros, dinero),
    };
  };
  return {
    venta: porClase("venta"),
    prestamo: porClase("prestamo"),
    deudores: new Set(
      espacio.registros.filter((r) => saldoRegistro(r) > 0).map(({ personaId }) => personaId),
    ).size,
    pagos: sumar(espacio.registros.map(({ pagos }) => pagos.length)),
  };
}

function conResumen(espacio: EspacioDemo, dinero: EstadoDinero) {
  const grupos = Map.groupBy(espacio.registros, ({ listadoId }) => listadoId);
  return (listado: Listado): ListadoConResumen => {
    const registros = grupos.get(listado.id) ?? [];
    return { ...listado, resumen: { personas: registros.length, ...resumir(registros, dinero) } };
  };
}

export function listados(espacio: EspacioDemo, filtro: FiltroListados) {
  const { clase, estado = "activos", categoriaId, q } = filtro;
  const elegidos = espacio.listados
    .filter(
      (listado) =>
        (!clase || listado.clase === clase) &&
        (!categoriaId || listado.categoriaId === categoriaId) &&
        (estado === "todos" || (estado === "archivados") === Boolean(listado.archivadoEn)) &&
        contiene(listado.nombre, q),
    )
    .sort((a, b) => comparar(b.creadoEn, a.creadoEn) || comparar(a.id, b.id));
  const pagina = paginar(elegidos, filtro);
  return { ...pagina, filas: pagina.filas.map(conResumen(espacio, calcularEstadoDinero(espacio))) };
}

export const listado = (espacio: EspacioDemo, id: string) =>
  conResumen(espacio, calcularEstadoDinero(espacio))(buscar(espacio.listados, id));

function aFila(espacio: EspacioDemo, dinero: EstadoDinero, registro: Registro): FilaRegistro {
  const { total, pagado, debe, confirmado, porConfirmar, sinEntregar } = resumir(
    [registro],
    dinero,
  );
  return {
    registroId: registro.id,
    listadoId: registro.listadoId,
    clienteId: registro.personaId,
    cliente: nombrePersona(espacio, registro.personaId),
    total,
    pagado,
    debe,
    estadoPago: !total ? "sin_compras" : !pagado ? "pendiente" : debe ? "parcial" : "pagado",
    fechaDevolucion: registro.fechaDevolucion ?? null,
    vencido: estaVencido(registro),
    productos: registro.productos.length,
    pesoOz: pesoRegistro(registro),
    conceptos: registro.productos.map(({ concepto }) => concepto).join(", "),
    confirmado,
    porConfirmar,
    sinEntregar,
    metodos: [...new Set(registro.pagos.map(({ metodo }) => metodo))].sort(comparar),
  };
}

export function registros(
  espacio: EspacioDemo,
  listadoId: string,
  filtro: FiltroRegistros,
): Pagina<FilaRegistro> {
  buscar(espacio.listados, listadoId);
  const { q, estado, metodoId, receptorId, registroId } = filtro;
  const metodo = metodosDe(espacio).find(({ id }) => id === metodoId)?.nombre;
  const dinero = calcularEstadoDinero(espacio);
  const filas = espacio.registros
    .filter(
      (registro) =>
        registro.listadoId === listadoId &&
        (!registroId || registro.id === registroId) &&
        (!metodoId || registro.pagos.some((pago) => pago.metodo === metodo)) &&
        (!receptorId || registro.pagos.some((pago) => pago.receptorId === receptorId)),
    )
    .map((registro) => aFila(espacio, dinero, registro))
    .filter(
      (fila) =>
        contiene(fila.cliente, q) &&
        (!estado ||
          (estado === "deben"
            ? fila.debe > 0
            : estado === "sin_entregar"
              ? fila.sinEntregar + fila.porConfirmar > 0
              : fila.estadoPago === estado)),
    )
    .sort(
      (a, b) =>
        comparar(normalizar(a.cliente), normalizar(b.cliente)) ||
        comparar(a.registroId, b.registroId),
    );
  return paginar(filas, filtro);
}

function filasClientes(espacio: EspacioDemo): FilaCliente[] {
  const grupos = Map.groupBy(espacio.registros, ({ personaId }) => personaId);
  return espacio.personas.flatMap(({ id, nombre }) => {
    const propios = grupos.get(id);
    if (!propios) return [];
    const total = sumar(propios.map(totalRegistro));
    const pagado = sumar(propios.map(pagadoRegistro));
    return [
      { clienteId: id, nombre, registros: propios.length, total, pagado, debe: total - pagado },
    ];
  });
}

export function clientes(espacio: EspacioDemo, filtro: FiltroClientes): PaginaClientes {
  const { q, conDeuda, orden } = filtro;
  const filas = filasClientes(espacio)
    .filter(
      ({ nombre, debe }) => contiene(nombre, q) && (!conDeuda || (conDeuda === "si") === debe > 0),
    )
    .sort(
      (a, b) =>
        (orden === "deuda" ? b.debe - a.debe : 0) ||
        comparar(normalizar(a.nombre), normalizar(b.nombre)),
    );
  return { ...paginar(filas, filtro), debe: sumar(filas.map(({ debe }) => debe)) };
}

export function detalle(espacio: EspacioDemo, consulta: ConsultaDetalle): Detalle {
  const creado = new Map(espacio.listados.map(({ id, creadoEn }) => [id, creadoEn]));
  const elegidos = espacio.registros
    .filter((r) =>
      "registroId" in consulta ? r.id === consulta.registroId : r.personaId === consulta.clienteId,
    )
    .sort((a, b) => comparar(creado.get(b.listadoId) ?? "", creado.get(a.listadoId) ?? ""));
  if (!elegidos.length) {
    throw new ErrorCifra("no_encontrado", "No existe o no tienes acceso.");
  }
  const { filas, total } = paginar(elegidos, {
    pagina: "pagina" in consulta ? consulta.pagina : 1,
    porPagina: ("porPagina" in consulta && consulta.porPagina) || 10,
  });
  const ids = new Set(filas.map(({ id }) => id));
  const propias = <T extends { partidas: { registroId: string }[] }>(lista: T[]) =>
    lista
      .map((uno) => ({ ...uno, partidas: uno.partidas.filter((p) => ids.has(p.registroId)) }))
      .filter(({ partidas }) => partidas.length);
  return {
    total,
    cliente:
      "clienteId" in consulta
        ? filasClientes(espacio).find(({ clienteId }) => clienteId === consulta.clienteId)
        : undefined,
    registros: filas,
    listados: espacio.listados.filter(({ id }) => filas.some((r) => r.listadoId === id)),
    personas: espacio.personas.filter(({ id }) => filas.some((r) => r.personaId === id)),
    entregas: propias(espacio.entregas),
    confirmaciones: propias(espacio.confirmaciones),
  };
}

export function pagos(espacio: EspacioDemo, filtro: FiltroPagos): PaginaPagos {
  const { q, tipo, metodoId, receptorId } = filtro;
  const metodo = metodosDe(espacio).find(({ id }) => id === metodoId)?.nombre;
  const nombres = new Map(espacio.listados.map(({ id, nombre }) => [id, nombre]));
  const dinero = calcularEstadoDinero(espacio);
  const filas = espacio.registros
    .flatMap((registro) => {
      const cliente = nombrePersona(espacio, registro.personaId);
      const nombreListado = nombres.get(registro.listadoId) ?? "Listado";
      if (!contiene(`${cliente} ${nombreListado}`, q)) return [];
      return registro.pagos.map((pago): FilaPago => ({
        pagoId: pago.id,
        registroId: registro.id,
        listadoId: registro.listadoId,
        listado: nombreListado,
        clienteId: registro.personaId,
        cliente,
        tipo: pago.tipo,
        montoNeto: pago.monto,
        metodo: pago.metodo,
        fecha: pago.fecha,
        receptorId: pago.receptorId,
        receptor: nombreResponsable(espacio, pago.receptorId),
        ...ubicarPago(pago, dinero),
      }));
    })
    .filter(
      (pago) =>
        (!tipo || pago.tipo === tipo) &&
        (!metodoId || pago.metodo === metodo) &&
        (!receptorId || pago.receptorId === receptorId),
    )
    .sort((a, b) => comparar(b.fecha, a.fecha) || comparar(a.pagoId, b.pagoId));
  return { ...paginar(filas, filtro), monto: sumar(filas.map(({ montoNeto }) => montoNeto)) };
}

export function cobradores(espacio: EspacioDemo): CuentaCobrador[] {
  const dinero = calcularEstadoDinero(espacio);
  const cuentas = new Map<string, CuentaCobrador>();
  for (const pago of espacio.registros.flatMap(({ pagos: lista }) => lista)) {
    const cuenta = cuentas.get(pago.receptorId) ?? {
      responsableId: pago.receptorId,
      recibido: 0,
      sinEntregar: 0,
      porConfirmar: 0,
    };
    const { sinEntregar, porConfirmar } = ubicarPago(pago, dinero);
    cuenta.recibido += pago.monto;
    cuenta.sinEntregar += sinEntregar;
    cuenta.porConfirmar += porConfirmar;
    cuentas.set(pago.receptorId, cuenta);
  }
  return [...cuentas.values()];
}

export function traslados(espacio: EspacioDemo, filtro: Paginacion): Pagina<Traslado> {
  const confirmadas = new Set(espacio.confirmaciones.map(({ entregaId }) => entregaId));
  const aTraslado =
    (confirmada: boolean) =>
    ({ id, fecha, autorId, partidas }: EspacioDemo["entregas"][number]): Traslado => ({
      id,
      confirmada,
      fecha,
      autorId,
      monto: sumarPartidas(partidas),
      pagos: partidas.length,
      anulable: !confirmada && !confirmadas.has(id),
    });
  const filas = [
    ...espacio.entregas.map(aTraslado(false)),
    ...espacio.confirmaciones.map(aTraslado(true)),
  ].sort((a, b) => comparar(b.fecha, a.fecha) || comparar(a.id, b.id));
  return paginar(filas, filtro);
}

export function dinero(
  espacio: EspacioDemo,
  { registroIds, cobradorId }: { registroIds?: string[]; cobradorId?: string },
): DineroCobrador[] {
  const estado = calcularEstadoDinero(espacio);
  const activo = responsableActivo(espacio);
  const elegidos = registroIds && new Set(registroIds);
  const cuentas = new Map<string, DineroCobrador>();
  for (const registro of espacio.registros) {
    if (elegidos && !elegidos.has(registro.id)) continue;
    const vistos = new Map<string, boolean>();
    for (const pago of registro.pagos) {
      const { sinEntregar, porConfirmar } = ubicarPago(pago, estado);
      if (
        pago.rolReceptor !== "Cobrador" ||
        sinEntregar + porConfirmar <= 0 ||
        (cobradorId && pago.receptorId !== cobradorId) ||
        (!esAdministrador(activo) && pago.receptorId !== activo.id)
      )
        continue;
      const cuenta = cuentas.get(pago.receptorId) ?? {
        cobradorId: pago.receptorId,
        sinEntregar: 0,
        porConfirmar: 0,
        personasSinEntregar: 0,
        personas: 0,
      };
      cuenta.sinEntregar += sinEntregar;
      cuenta.porConfirmar += porConfirmar;
      vistos.set(pago.receptorId, (vistos.get(pago.receptorId) ?? false) || sinEntregar > 0);
      cuentas.set(pago.receptorId, cuenta);
    }
    for (const [id, conSinEntregar] of vistos) {
      const cuenta = cuentas.get(id)!;
      cuenta.personas += 1;
      if (conSinEntregar) cuenta.personasSinEntregar += 1;
    }
  }
  return [...cuentas.values()];
}

export function movimientos(espacio: EspacioDemo, filtro: FiltroMovimientos): Pagina<Movimiento> {
  const { q = "", tipo, orden } = filtro;
  const nombres = new Map(espacio.listados.map(({ id, nombre }) => [id, nombre]));
  const monto = leerCop(q);
  const filas = reunirMovimientos(espacio).filter(
    (movimiento) =>
      (!tipo || movimiento.tipo === tipo) &&
      (!q.trim() ||
        movimiento.monto === monto ||
        contiene(
          `${movimiento.titulo} ${nombres.get(movimiento.listadoId ?? "") ?? ""} ${movimiento.tipo}`,
          q,
        )),
  );
  // Es un orden estable: a igual monto, primero lo más reciente.
  if (orden === "monto") filas.sort((a, b) => b.monto - a.monto);
  return paginar(filas, filtro);
}

export function caja(espacio: EspacioDemo, desde: string): Caja {
  const todos = reunirMovimientos(espacio);
  const dias = [...Map.groupBy(todos, ({ fecha }) => diaColombia(fecha))]
    .filter(([dia]) => dia >= desde)
    .map(([dia, delDia]) => {
      const de = (tipo: Movimiento["tipo"]) =>
        sumar(delDia.filter((m) => m.tipo === tipo).map(({ monto }) => monto));
      return {
        dia,
        venta: de("venta"),
        abono: de("abono"),
        gasto: de("gasto"),
        operaciones: delDia.length,
      };
    })
    .sort((a, b) => comparar(a.dia, b.dia));
  return {
    ingresos: sumar(todos.filter(({ tipo }) => tipo !== "gasto").map(({ monto }) => monto)),
    gastos: sumar(todos.filter(({ tipo }) => tipo === "gasto").map(({ monto }) => monto)),
    dias,
  };
}

export function revision(
  espacio: EspacioDemo,
  listadoId: string,
  texto: string,
): RevisionImportacion {
  const actuales = espacio.registros
    .filter((registro) => registro.listadoId === listadoId)
    .map((registro) => ({
      nombre: nombrePersona(espacio, registro.personaId),
      total: totalRegistro(registro),
      pagado: pagadoRegistro(registro),
    }));
  const metodos = metodosDe(espacio)
    .filter(({ activo }) => activo)
    .map(({ nombre }) => nombre);
  return revisarImportacion(buscar(espacio.listados, listadoId), actuales, texto, metodos);
}

export function auditoria(espacio: EspacioDemo, filtro: FiltroAuditoria): Pagina<EntradaAuditoria> {
  if (!esAdministrador(responsableActivo(espacio))) {
    throw new ErrorCifra("sin_permiso", "Solo un administrador puede hacer esto.");
  }
  const { seccion, responsableId } = filtro;
  const entradas = (espacio.auditoria ?? []).filter(
    (entrada) =>
      (!seccion || entrada.seccion === seccion) &&
      (!responsableId || entrada.autorId === responsableId),
  );
  const pagina = paginar(entradas, filtro);
  return {
    ...pagina,
    filas: pagina.filas.map(({ id, fecha, autorId, titulo, detalle: texto }) => ({
      id,
      fecha,
      autor: nombreResponsable(espacio, autorId),
      titulo,
      detalle: texto,
    })),
  };
}
