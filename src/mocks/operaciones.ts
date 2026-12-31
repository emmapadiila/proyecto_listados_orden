/**
 * Reglas del backend simulado. Cada función recibe el espacio y devuelve uno nuevo.
 * Sirven de referencia para los servicios reales.
 */
import type {
  Anulable,
  CambioListado,
  CambioNegocio,
  DatosAjuste,
  DatosEntrega,
  DatosImportacion,
  DatosMetodo,
  DatosMovimiento,
  DatosPago,
  DatosPersona,
  DatosResponsable,
  NuevoListado,
} from "@/types/api";
import type { Listado, Pago, PartidaDinero, Persona, Producto, Registro } from "@/types/cobros";
import { cotizar } from "@/modules/listados/validations/importacion";
import { describirAjuste, formatoCop, montoValido } from "@/utils/dinero";
import { ErrorCifra } from "@/utils/errores";
import { medidaProducto } from "@/utils/peso";
import {
  calcularEstadoDinero,
  esAdministrador,
  estaActivo,
  nombrePersona,
  pagadoRegistro,
  partidasDisponibles,
  responsableActivo,
  saldoRegistro,
  sumarPartidas,
  totalRegistro,
  ubicarPago,
} from "@/utils/saldos";
import { normalizar } from "@/utils/texto";
import { metodosDe, preferenciasDe, type EspacioDemo as Espacio } from "./espacio-demo";

const nuevoId = () => crypto.randomUUID();
const ahora = () => new Date().toISOString();

function exigirAdministrador(espacio: Espacio) {
  if (!esAdministrador(responsableActivo(espacio))) {
    throw new ErrorCifra("sin_permiso", "Solo un administrador puede hacer esto.");
  }
}

function buscarListado(espacio: Espacio, id: string) {
  const listado = espacio.listados.find((otro) => otro.id === id);
  if (!listado) throw new ErrorCifra("no_encontrado", "El listado ya no está disponible.");
  return listado;
}

/** Un listado archivado no admite cambios en sus personas, productos ni pagos nuevos. */
function buscarListadoAbierto(espacio: Espacio, id: string) {
  const listado = buscarListado(espacio, id);
  if (listado.archivadoEn) {
    throw new ErrorCifra(
      "regla_incumplida",
      "El listado está archivado. Restáuralo para hacer cambios.",
    );
  }
  return listado;
}

export function crearListado(espacio: Espacio, datos: NuevoListado) {
  const nombre = datos.nombre.trim();
  if (!nombre || (datos.precio !== undefined && !montoValido(datos.precio))) {
    throw new Error("Revisa el nombre y el precio.");
  }
  const listado: Listado = {
    id: nuevoId(),
    nombre,
    clase: datos.clase,
    precio: datos.clase === "venta" ? datos.precio : undefined,
    unidad: datos.unidad,
    creadoEn: ahora(),
    creadoPor: responsableActivo(espacio).id,
    categoriaId: datos.categoriaId,
  };
  return { espacio: { ...espacio, listados: [listado, ...espacio.listados] }, listado };
}

export function editarListado(espacio: Espacio, id: string, datos: CambioListado): Espacio {
  const listado = buscarListadoAbierto(espacio, id);
  // Como en la API, lo que no se incluye no cambia.
  const { nombre: escrito, precio, unidad, categoriaId } = { ...listado, ...datos };
  const nombre = escrito.trim();
  if (!nombre || (precio && !montoValido(precio))) {
    throw new Error("Revisa el nombre y el precio.");
  }
  const cambiado: Listado = {
    ...listado,
    nombre,
    precio: listado.clase === "venta" ? (precio ?? undefined) : undefined,
    unidad,
    categoriaId: categoriaId ?? undefined,
  };
  return {
    ...espacio,
    listados: espacio.listados.map((otro) => (otro.id === id ? cambiado : otro)),
  };
}

/** Copia la configuración y, si se pide, las personas. Nunca compras, pagos ni deudas. */
export function duplicarListado(
  espacio: Espacio,
  id: string,
  datos: { nombre: string; conPersonas: boolean },
) {
  const original = buscarListado(espacio, id);
  const { precio, unidad, clase, categoriaId } = original;
  const { espacio: conCopia, listado } = crearListado(espacio, {
    nombre: datos.nombre,
    clase,
    precio,
    unidad,
    categoriaId,
  });
  const copiados = datos.conPersonas
    ? espacio.registros
        .filter(({ listadoId }) => listadoId === id)
        .map(({ personaId }): Registro => ({
          id: nuevoId(),
          listadoId: listado.id,
          personaId,
          productos: [],
          pagos: [],
          cambios: [],
        }))
    : [];
  return { espacio: { ...conCopia, registros: [...espacio.registros, ...copiados] }, listado };
}

export function archivarListado(espacio: Espacio, id: string, archivar: boolean): Espacio {
  exigirAdministrador(espacio);
  buscarListado(espacio, id);
  return {
    ...espacio,
    listados: espacio.listados.map((listado) =>
      listado.id === id ? { ...listado, archivadoEn: archivar ? ahora() : undefined } : listado,
    ),
  };
}

export function guardarPersona(espacio: Espacio, listadoId: string, datos: DatosPersona) {
  const nombre = datos.nombre.trim().replace(/\s+/g, " ");
  const listado = buscarListadoAbierto(espacio, listadoId);
  if (datos.fechaDevolucion && listado.clase !== "prestamo") {
    throw new Error("Solo los préstamos tienen fecha de devolución.");
  }
  // Sin monto se calcula con el precio del listado, igual que PostgreSQL.
  const productos = datos.productos.map((producto) => ({
    ...producto,
    monto: producto.monto ?? cotizar(listado, producto) ?? 0,
  }));
  if (!nombre || !productos.length || productos.some((p) => !montoValido(p.monto))) {
    throw new Error("Revisa el nombre y los valores de los productos.");
  }
  if (productos.some(({ pesoOz }) => pesoOz !== undefined && !(pesoOz > 0))) {
    throw new Error("Revisa el peso de los productos.");
  }

  const editado = datos.registroId
    ? espacio.registros.find((r) => r.id === datos.registroId && r.listadoId === listadoId)
    : undefined;
  if (datos.registroId && !editado) throw new Error("Este registro ya no está disponible.");

  const { persona, personas } = resolverPersona(espacio, nombre, editado);
  const enListado = espacio.registros.find(
    (r) => r.listadoId === listadoId && r.personaId === persona.id,
  );
  if (editado && enListado && enListado.id !== editado.id) {
    throw new Error("Esta persona ya tiene un registro en el listado.");
  }

  const actual = editado ?? enListado;
  const autorId = responsableActivo(espacio).id;
  const fecha = ahora();
  const recibidos = productos.map((producto): Producto => {
    const previo = editado?.productos.find(({ id }) => id === producto.id);
    return {
      ...producto,
      id: previo?.id ?? nuevoId(),
      fecha: previo?.fecha ?? fecha,
      registradoPor: previo?.registradoPor ?? autorId,
    };
  });
  const registro: Registro = {
    id: actual?.id ?? nuevoId(),
    listadoId,
    personaId: persona.id,
    productos: editado ? recibidos : [...(actual?.productos ?? []), ...recibidos],
    pagos: actual?.pagos ?? [],
    cambios: actual?.cambios ?? [],
    fechaDevolucion:
      datos.fechaDevolucion === undefined
        ? actual?.fechaDevolucion
        : (datos.fechaDevolucion ?? undefined),
  };
  if (saldoRegistro(registro) < 0) {
    throw new Error("El total no puede ser menor que lo que la persona ya pagó.");
  }
  if (editado) {
    const texto = describirCambio(
      nombrePersona(espacio, editado.personaId),
      editado,
      nombre,
      registro,
    );
    registro.cambios = [...editado.cambios, { id: nuevoId(), fecha, autorId, texto }];
  }
  return { espacio: reemplazarRegistro({ ...espacio, personas }, registro), registro };
}

function resolverPersona(espacio: Espacio, nombre: string, editado?: Registro) {
  const clave = normalizar(nombre);
  const existente = espacio.personas.find((persona) => normalizar(persona.nombre) === clave);
  const propia = espacio.personas.find(({ id }) => id === editado?.personaId);
  const soloAqui =
    propia && espacio.registros.filter(({ personaId }) => personaId === propia.id).length === 1;

  // Al editar: corregir la escritura, o renombrar a quien solo aparece en este registro.
  if (propia && (existente ? existente.id === propia.id : soloAqui)) {
    const persona: Persona = { ...propia, nombre };
    return {
      persona,
      personas: espacio.personas.map((otra) => (otra.id === persona.id ? persona : otra)),
    };
  }
  if (existente) return { persona: existente, personas: espacio.personas };
  const persona: Persona = { id: nuevoId(), nombre };
  return { persona, personas: [...espacio.personas, persona] };
}

function describirCambio(antes: string, previo: Registro, despues: string, nuevo: Registro) {
  const detalle = previo.productos
    .map((producto) => {
      const medida = medidaProducto(producto);
      return `${producto.concepto} (${formatoCop(producto.monto)}${medida ? `, ${medida}` : ""})`;
    })
    .join("; ");
  const nombre = antes === despues ? "" : `${antes} → ${despues}. `;
  return `${nombre}Total: ${formatoCop(totalRegistro(previo))} → ${formatoCop(totalRegistro(nuevo))}. Antes: ${detalle}.`;
}

function reemplazarRegistro(espacio: Espacio, registro: Registro): Espacio {
  const existe = espacio.registros.some(({ id }) => id === registro.id);
  return {
    ...espacio,
    registros: existe
      ? espacio.registros.map((otro) => (otro.id === registro.id ? registro : otro))
      : [...espacio.registros, registro],
  };
}

const metodoDisponible = (espacio: Espacio, nombre: string) =>
  metodosDe(espacio).some((metodo) => metodo.activo && metodo.nombre === nombre);

export function registrarPago(espacio: Espacio, registroId: string, datos: DatosPago): Espacio {
  const registro = espacio.registros.find(({ id }) => id === registroId);
  const receptor = espacio.responsables.find(({ id }) => id === datos.receptorId);
  if (!registro || !receptor || !estaActivo(receptor) || !metodoDisponible(espacio, datos.metodo)) {
    throw new Error("Revisa el método y quién recibió el dinero.");
  }
  buscarListadoAbierto(espacio, registro.listadoId);
  const activo = responsableActivo(espacio);
  if (!esAdministrador(activo) && receptor.id !== activo.id) {
    throw new ErrorCifra(
      "sin_permiso",
      "Como cobrador, solo puedes registrar dinero que recibiste tú.",
    );
  }
  const saldo = saldoRegistro(registro);
  if (datos.monto === null && datos.saldo !== undefined && datos.saldo !== saldo) {
    throw new ErrorCifra(
      "saldo_cambiado",
      `El saldo cambió: ahora debe ${formatoCop(saldo)}. Revísalo y confirma de nuevo.`,
    );
  }
  const monto = datos.monto ?? saldo;
  if (!montoValido(monto) || monto > saldo) {
    throw new Error("El monto debe ser mayor a cero y no superar el saldo pendiente.");
  }
  const registradoEn = ahora();
  const fecha = datos.fecha ?? registradoEn;
  const momento = Date.parse(fecha);
  if (!Number.isFinite(momento) || momento > Date.parse(registradoEn)) {
    throw new Error("La fecha del pago no puede estar en el futuro.");
  }
  const pago: Pago = {
    id: nuevoId(),
    tipo: datos.monto === null ? "completo" : "abono",
    monto,
    metodo: datos.metodo,
    fecha,
    registradoEn,
    registradoPor: activo.id,
    receptorId: receptor.id,
    rolReceptor: receptor.rol,
  };
  return reemplazarRegistro(espacio, { ...registro, pagos: [...registro.pagos, pago] });
}

function buscarPago(espacio: Espacio, id: string) {
  for (const registro of espacio.registros) {
    const pago = registro.pagos.find((otro) => otro.id === id);
    if (pago) return { registro, pago };
  }
  throw new ErrorCifra("no_encontrado", "El pago ya no está disponible.");
}

export function ajustarPago(
  espacio: Espacio,
  pagoId: string,
  { tipo, monto, motivo }: DatosAjuste,
): Espacio {
  exigirAdministrador(espacio);
  if (!motivo.trim() || !montoValido(Math.abs(monto)) || (tipo !== "pago" && monto > 0)) {
    throw new Error("Revisa el monto y el motivo del ajuste.");
  }
  const { registro, pago } = buscarPago(espacio, pagoId);
  if (pago.rolReceptor === "Administrador") {
    if (tipo !== "pago") {
      throw new Error("Este pago lo recibió un administrador: solo se ajusta su monto.");
    }
  } else if (!calcularEstadoDinero(espacio).confirmado.get(pagoId)) {
    throw new Error("Este pago aún no se ha confirmado: anúlalo y regístralo de nuevo.");
  }

  const corregido = { ...pago, monto: tipo === "recepcion" ? pago.monto : pago.monto + monto };
  const nuevo = {
    ...registro,
    pagos: registro.pagos
      .map((otro) => (otro.id === pagoId ? corregido : otro))
      .filter((otro) => otro.monto),
    cambios: [
      ...registro.cambios,
      {
        id: nuevoId(),
        fecha: ahora(),
        autorId: responsableActivo(espacio).id,
        texto: describirAjuste(monto, motivo.trim()),
      },
    ],
  };
  let resultado = reemplazarRegistro(espacio, nuevo);
  // El dinero de un cobrador se cuenta por confirmaciones: la diferencia es una más.
  if (pago.rolReceptor === "Cobrador" && tipo !== "sin_entregar") {
    const partidas = [{ registroId: registro.id, pagoId, monto }];
    resultado = {
      ...resultado,
      confirmaciones: [
        ...resultado.confirmaciones,
        { id: nuevoId(), fecha: ahora(), autorId: responsableActivo(espacio).id, partidas },
      ],
    };
  }
  const { confirmado, sinEntregar, porConfirmar } = ubicarPago(
    corregido,
    calcularEstadoDinero(resultado),
  );
  if (Math.min(corregido.monto, confirmado, sinEntregar, porConfirmar) < 0) {
    throw new Error("El ajuste supera el dinero disponible en ese estado.");
  }
  if (saldoRegistro(nuevo) < 0) {
    throw new Error("Lo pagado no puede superar el total de la persona.");
  }
  return resultado;
}

export function anular(espacio: Espacio, que: Anulable, id: string, motivo: string): Espacio {
  exigirAdministrador(espacio);
  if (!motivo.trim()) throw new Error("Escribe el motivo.");
  if (que === "movimiento") {
    return { ...espacio, movimientos: espacio.movimientos.filter((otro) => otro.id !== id) };
  }
  if (que === "entrega") {
    if (espacio.confirmaciones.some(({ entregaId }) => entregaId === id)) {
      throw new Error("No se puede anular: ya se confirmó parte de esta entrega.");
    }
    return { ...espacio, entregas: espacio.entregas.filter((otra) => otra.id !== id) };
  }
  const { registro, pago } = buscarPago(espacio, id);
  if (pago.rolReceptor === "Administrador") {
    throw new Error("Este pago ya está confirmado: corrígelo con un ajuste.");
  }
  if (calcularEstadoDinero(espacio).entregado.get(id)) {
    throw new Error("No se puede anular: el dinero de este pago ya se entregó o se confirmó.");
  }
  const pagos = registro.pagos.filter((otro) => otro.id !== id);
  return reemplazarRegistro(espacio, { ...registro, pagos });
}

export function registrarEntrega(espacio: Espacio, datos: DatosEntrega): Espacio {
  if (!datos.registroIds && !datos.cobradorId) {
    throw new Error("Indica las personas o el cobrador.");
  }
  const disponibles = partidasDisponibles(
    espacio,
    datos.registroIds ?? espacio.registros.map(({ id }) => id),
    datos.accion,
    datos.cobradorId,
  );
  const total = sumarPartidas(disponibles);
  let restante = datos.monto ?? total;
  if (!montoValido(restante) || restante > total) {
    throw new Error("El monto no puede superar lo que queda por entregar o confirmar.");
  }

  const porEntrega = new Map<string | undefined, PartidaDinero[]>();
  for (const { entregaId, registroId, pagoId, monto: disponible } of disponibles) {
    if (!restante) break;
    const monto = Math.min(disponible, restante);
    porEntrega.set(entregaId, [
      ...(porEntrega.get(entregaId) ?? []),
      { registroId, pagoId, monto },
    ]);
    restante -= monto;
  }

  const base = { fecha: ahora(), autorId: responsableActivo(espacio).id };
  if (datos.accion === "entregar") {
    const entrega = { ...base, id: nuevoId(), partidas: porEntrega.get(undefined) ?? [] };
    return { ...espacio, entregas: [...espacio.entregas, entrega] };
  }
  const confirmaciones = [...porEntrega].map(([entregaId, partidas]) => ({
    ...base,
    id: nuevoId(),
    entregaId,
    partidas,
  }));
  return { ...espacio, confirmaciones: [...espacio.confirmaciones, ...confirmaciones] };
}

export function importarPersonas(
  espacio: Espacio,
  listadoId: string,
  { filas, receptorId }: DatosImportacion,
): Espacio {
  buscarListadoAbierto(espacio, listadoId);
  let actual = espacio;
  for (const fila of filas) {
    const clave = normalizar(fila.nombre);
    let registro = actual.registros.find(
      (r) => r.listadoId === listadoId && normalizar(nombrePersona(actual, r.personaId)) === clave,
    );
    if (!registro || totalRegistro(registro) !== fila.total) {
      const resultado = guardarPersona(actual, listadoId, {
        nombre: registro ? nombrePersona(actual, registro.personaId) : fila.nombre,
        registroId: registro?.id,
        productos: registro
          ? ajustarProductos(registro, fila.total, fila.nombre)
          : [
              {
                concepto: "Importación de WhatsApp",
                monto: fila.total,
                pesoOz: fila.pesoOz,
                cantidad: fila.cantidad,
              },
            ],
      });
      actual = resultado.espacio;
      registro = resultado.registro;
    }
    const nuevoPago = fila.pagado - pagadoRegistro(registro);
    if (nuevoPago < 0) {
      throw new Error(`${fila.nombre} ya tiene pagos por más de lo que indica el texto.`);
    }
    if (nuevoPago > 0) {
      actual = registrarPago(actual, registro.id, {
        monto: nuevoPago === saldoRegistro(registro) ? null : nuevoPago,
        metodo: fila.metodo ?? "Otro",
        receptorId,
      });
    }
  }
  return actual;
}

/** Lleva los productos al nuevo total sin perder ninguno, empezando por el último. */
function ajustarProductos(registro: Registro, total: number, nombre: string) {
  if (total < registro.productos.length) {
    throw new Error(`No se pudo ajustar el total de ${nombre}. Edita su registro en el listado.`);
  }
  let diferencia = total - totalRegistro(registro);
  return registro.productos
    .toReversed()
    .map(({ id, concepto, monto, pesoOz, cantidad }) => {
      const cambio = Math.max(diferencia, 1 - monto);
      diferencia -= cambio;
      return { id, concepto, monto: monto + cambio, pesoOz, cantidad };
    })
    .toReversed();
}

export function registrarMovimiento(espacio: Espacio, datos: DatosMovimiento): Espacio {
  const titulo = datos.titulo.trim();
  if (!titulo || !montoValido(datos.monto)) throw new Error("Revisa el monto y el concepto.");
  const movimiento = { ...datos, titulo, id: nuevoId(), fecha: ahora() };
  return { ...espacio, movimientos: [movimiento, ...espacio.movimientos] };
}

export function guardarResponsable(espacio: Espacio, datos: DatosResponsable): Espacio {
  exigirAdministrador(espacio);
  const nombre = datos.nombre.trim();
  if (!nombre) throw new Error("Escribe un nombre para el responsable.");
  const cambio = { nombre, rol: datos.rol, correo: datos.correo, activo: datos.activo ?? true };
  const responsables = datos.id
    ? espacio.responsables.map((r) => (r.id === datos.id ? { ...r, ...cambio } : r))
    : [...espacio.responsables, { id: nuevoId(), ...cambio }];
  if (!responsables.some((r) => esAdministrador(r) && estaActivo(r))) {
    throw new Error("Debe quedar al menos un administrador.");
  }
  return { ...espacio, responsables };
}

export function activarResponsable(espacio: Espacio, id: string): Espacio {
  if (!espacio.responsables.some((r) => r.id === id && estaActivo(r))) {
    throw new Error("Este responsable ya no está disponible.");
  }
  return { ...espacio, responsableActivoId: id };
}

function nombreUnico(lista: { id: string; nombre: string }[], nombre: string, id?: string) {
  const limpio = nombre.trim().replace(/\s+/g, " ");
  if (!limpio) throw new Error("Escribe un nombre.");
  const clave = normalizar(limpio);
  if (lista.some((otro) => otro.id !== id && normalizar(otro.nombre) === clave)) {
    throw new ErrorCifra("duplicado", "Ya existe uno con ese nombre.");
  }
  return limpio;
}

export function guardarCategoria(
  espacio: Espacio,
  { id, nombre }: { id?: string; nombre: string },
): Espacio {
  const categorias = espacio.categorias ?? [];
  const limpio = nombreUnico(categorias, nombre, id);
  return {
    ...espacio,
    categorias: id
      ? categorias.map((otra) => (otra.id === id ? { id, nombre: limpio } : otra))
      : [...categorias, { id: nuevoId(), nombre: limpio }],
  };
}

export function eliminarCategoria(espacio: Espacio, id: string): Espacio {
  exigirAdministrador(espacio);
  return {
    ...espacio,
    categorias: espacio.categorias?.filter((otra) => otra.id !== id),
    listados: espacio.listados.map((listado) =>
      listado.categoriaId === id ? { ...listado, categoriaId: undefined } : listado,
    ),
  };
}

export function configurarNegocio(espacio: Espacio, cambios: CambioNegocio): Espacio {
  exigirAdministrador(espacio);
  const { nombre, ...preferencias } = cambios;
  if (nombre !== undefined && !nombre.trim()) throw new Error("Escribe el nombre del negocio.");
  if (cambios.precioLibra && !montoValido(cambios.precioLibra)) {
    throw new Error("Revisa el precio por libra.");
  }
  const metodoId = cambios.metodoPredeterminadoId;
  if (metodoId && !metodosDe(espacio).some(({ id, activo }) => id === metodoId && activo)) {
    throw new Error("Selecciona un método de pago válido.");
  }
  // `null` quita el valor.
  const limpias = Object.fromEntries(
    Object.entries(preferencias).map(([clave, valor]) => [clave, valor ?? undefined]),
  );
  return {
    ...espacio,
    nombre: nombre?.trim() ?? espacio.nombre,
    preferencias: { ...preferenciasDe(espacio), ...limpias },
  };
}

export function guardarMetodo(espacio: Espacio, { id, nombre, activo }: DatosMetodo): Espacio {
  exigirAdministrador(espacio);
  const previos = metodosDe(espacio);
  const previo = previos.find((otro) => otro.id === id);
  if (id && !previo) throw new Error("Este método de pago ya no está disponible.");
  // Los comunes solo se muestran u ocultan.
  const limpio = previo && !previo.propio ? previo.nombre : nombreUnico(previos, nombre, id);
  const metodos = previo
    ? previos.map((otro) => (otro.id === id ? { ...otro, nombre: limpio, activo } : otro))
    : [...previos, { id: nuevoId(), nombre: limpio, activo, propio: true }];
  if (!metodos.some((metodo) => metodo.activo)) {
    throw new Error("Deja al menos un método de pago activo.");
  }
  // Los pagos guardan el nombre: al renombrar un método, el historial también cambia.
  const renombrado = previo && previo.nombre !== limpio;
  const preferencias = preferenciasDe(espacio);
  return {
    ...espacio,
    metodos,
    registros: renombrado
      ? espacio.registros.map((registro) => ({
          ...registro,
          pagos: registro.pagos.map((pago) =>
            pago.metodo === previo.nombre ? { ...pago, metodo: limpio } : pago,
          ),
        }))
      : espacio.registros,
    preferencias:
      !activo && preferencias.metodoPredeterminadoId === id
        ? { ...preferencias, metodoPredeterminadoId: undefined }
        : preferencias,
  };
}

/** Negocio recién creado, sin datos de ejemplo. */
export function crearNegocio(datos: { nombre: string; responsable: string }): Espacio {
  const nombre = datos.responsable.trim();
  if (!nombre || !datos.nombre.trim()) throw new Error("Escribe tu nombre y el del negocio.");
  const administrador = { id: nuevoId(), nombre, rol: "Administrador" as const };
  return {
    nombre: datos.nombre.trim(),
    listados: [],
    personas: [],
    registros: [],
    responsables: [administrador],
    responsableActivoId: administrador.id,
    entregas: [],
    confirmaciones: [],
    movimientos: [],
  };
}
