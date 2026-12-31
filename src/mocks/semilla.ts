/** Datos de ejemplo ficticios, en pesos colombianos. Las fechas son relativas a hoy. */
import type {
  Confirmacion,
  Entrega,
  Espacio,
  Listado,
  MetodoPago,
  Movimiento,
  PartidaDinero,
  Persona,
  Registro,
  Responsable,
  TipoMovimiento,
} from "@/types/cobros";
import { precioPorPeso } from "@/utils/peso";
import { normalizar } from "@/utils/texto";
import { idDemo } from "./id-demo";

const LAURA: Responsable = { id: idDemo("laura"), nombre: "Laura Gómez", rol: "Administrador" };
const ANDRES: Responsable = { id: idDemo("andres"), nombre: "Andrés Rojas", rol: "Cobrador" };
const PAOLA: Responsable = { id: idDemo("paola"), nombre: "Paola Herrera", rol: "Cobrador" };

/** [concepto, monto, peso en onzas, cantidad] */
type ProductoSemilla = [string, number, number?, number?];
/** [monto, método, receptor, hace cuántos días, hora] */
type PagoSemilla = [number, MetodoPago, Responsable, number, number];

interface ListadoSemilla {
  id: string;
  nombre: string;
  clase: Listado["clase"];
  precio?: number;
  unidad?: Listado["unidad"];
  hace: number;
  personas: [string, ProductoSemilla[], PagoSemilla[]?][];
}

const PRECIO_POLLO = 9_500;
const pollo = (libras: number, onzas = 0): ProductoSemilla => {
  const peso = libras * 16 + onzas;
  return ["Pollo entero", precioPorPeso(PRECIO_POLLO, peso), peso];
};
const huevos = (canastas: number): ProductoSemilla => [
  "Huevos AA x30",
  canastas * 18_500,
  undefined,
  canastas,
];

const LISTADOS: ListadoSemilla[] = [
  {
    id: idDemo("pollos-2"),
    nombre: "Pollos — Lista 2",
    clase: "venta",
    precio: PRECIO_POLLO,
    hace: 2,
    personas: [
      ["Carlos Pérez", [pollo(5, 8)], [[52_250, "Nequi", LAURA, 0, 9]]],
      ["Marta Lucía Cárdenas", [pollo(6, 12)], [[30_000, "Efectivo", ANDRES, 0, 10]]],
      ["Yesid Castro", [pollo(4)]],
      [
        "Diana Marcela Ortiz",
        [pollo(7, 4), ["Menudencias", 8_000, 24]],
        [[40_000, "Daviplata", LAURA, 1, 15]],
      ],
      ["Jhon Jairo Mendoza", [pollo(5)], [[47_500, "Efectivo", ANDRES, 1, 11]]],
      ["Rosalba Quintero", [pollo(8, 8)]],
      ["Kevin Salcedo", [pollo(3, 12)], [[35_625, "Efectivo", PAOLA, 0, 8]]],
      ["Luz Marina Vega", [pollo(6)], [[20_000, "Transferencia", LAURA, 1, 17]]],
    ],
  },
  {
    id: idDemo("costilla"),
    nombre: "Costilla y cerdo",
    clase: "venta",
    hace: 4,
    personas: [
      [
        "Carlos Pérez",
        [
          ["Costilla de res", 48_000, 64],
          ["Chorizo santarrosano", 22_000, undefined, 10],
        ],
        [[70_000, "Efectivo", ANDRES, 2, 16]],
      ],
      [
        "Sandra Milena Peña",
        [
          ["Lomo de cerdo", 56_000, 72],
          ["Tocineta", 18_500, 16],
        ],
        [[25_000, "Nequi", LAURA, 2, 9]],
      ],
      [
        "Wilmer Barrios",
        [["Costilla de cerdo", 39_000, 56]],
        [[39_000, "Efectivo", ANDRES, 3, 14]],
      ],
      [
        "Rosalba Quintero",
        [["Pernil de cerdo", 84_000, 128]],
        [[50_000, "Efectivo", PAOLA, 2, 12]],
      ],
    ],
  },
  {
    id: idDemo("huevos"),
    nombre: "Huevos por canasta",
    clase: "venta",
    precio: 18_500,
    unidad: "unidad",
    hace: 6,
    personas: [
      ["Tienda Doña Nubia", [huevos(6)], [[111_000, "Transferencia", LAURA, 5, 10]]],
      ["Marta Lucía Cárdenas", [huevos(2)], [[37_000, "Efectivo", PAOLA, 4, 13]]],
      ["Yesid Castro", [huevos(1)], [[18_500, "Nequi", LAURA, 5, 18]]],
      ["Panadería La Espiga", [huevos(10)], [[100_000, "Efectivo", ANDRES, 4, 9]]],
    ],
  },
  {
    id: idDemo("pollos-1"),
    nombre: "Pollos — Lista 1",
    clase: "venta",
    precio: PRECIO_POLLO,
    hace: 12,
    personas: [
      ["Carlos Pérez", [pollo(6)], [[57_000, "Efectivo", LAURA, 11, 10]]],
      ["Diana Marcela Ortiz", [pollo(5, 4)], [[49_875, "Nequi", LAURA, 10, 12]]],
      [
        "Wilmer Barrios",
        [pollo(9)],
        [
          [45_000, "Efectivo", ANDRES, 10, 16],
          [40_500, "Efectivo", ANDRES, 6, 11],
        ],
      ],
      ["Sandra Milena Peña", [pollo(4, 8)], [[42_750, "Daviplata", LAURA, 9, 9]]],
    ],
  },
  { id: idDemo("ancheta"), nombre: "Pedidos especiales", clase: "venta", hace: 0, personas: [] },
  {
    id: idDemo("prestamos-equipo"),
    nombre: "Préstamos del equipo",
    clase: "prestamo",
    hace: 20,
    personas: [
      ["Kevin Salcedo", [["Adelanto de quincena", 250_000]], [[100_000, "Nequi", LAURA, 5, 8]]],
      [
        "Jhon Jairo Mendoza",
        [["Arreglo de la moto", 400_000]],
        [
          [150_000, "Efectivo", ANDRES, 8, 17],
          [100_000, "Efectivo", ANDRES, 1, 18],
        ],
      ],
      [
        "Luz Marina Vega",
        [["Útiles escolares", 180_000]],
        [[180_000, "Transferencia", LAURA, 3, 10]],
      ],
    ],
  },
  {
    id: idDemo("prestamos-clientes"),
    nombre: "Préstamos a clientes",
    clase: "prestamo",
    hace: 15,
    personas: [
      [
        "Tienda Doña Nubia",
        [["Surtido de la tienda", 600_000]],
        [[200_000, "Transferencia", LAURA, 7, 11]],
      ],
      ["Yesid Castro", [["Recibo de la luz", 120_000]]],
    ],
  },
];

/** [tipo, título, monto, hace cuántos días, hora] */
const MOVIMIENTOS: [TipoMovimiento, string, number, number, number][] = [
  ["gasto", "Gasolina de los domicilios", 28_000, 0, 7],
  ["gasto", "Bolsas y empaques", 24_500, 1, 9],
  ["abono", "Venta de mostrador", 46_000, 2, 17],
  ["gasto", "Hielo para el transporte", 15_000, 3, 7],
  ["abono", "Venta de mostrador", 62_000, 5, 16],
  ["gasto", "Domiciliario", 45_000, 6, 18],
  ["gasto", "Compra de pollo al proveedor", 180_000, 13, 6],
  ["abono", "Domicilios de la semana", 85_000, 17, 15],
];

export function crearSemilla(): Espacio {
  const ahora = Date.now();
  // Lo que caería en el futuro se deja un poco antes de ahora.
  const fecha = (hace: number, hora: number) => {
    const dia = new Date(ahora);
    dia.setDate(dia.getDate() - hace);
    dia.setHours(hora, (hora * 7) % 60, 0, 0);
    return new Date(Math.min(dia.getTime(), ahora - (24 - hora) * 60_000)).toISOString();
  };

  const personas = new Map<string, Persona>();
  const obtenerPersona = (nombre: string) => {
    const id = idDemo(normalizar(nombre));
    const persona = personas.get(id) ?? { id, nombre };
    personas.set(id, persona);
    return persona;
  };

  const registros = LISTADOS.flatMap((listado) =>
    listado.personas.map(([nombre, productos, pagos = []]): Registro => {
      const persona = obtenerPersona(nombre);
      const id = idDemo(`${listado.id}-${persona.id}`);
      let saldo = productos.reduce((suma, [, monto]) => suma + monto, 0);
      return {
        id,
        listadoId: listado.id,
        personaId: persona.id,
        cambios: [],
        productos: productos.map(([concepto, monto, pesoOz, cantidad], indice) => ({
          id: idDemo(`${id}-producto-${indice}`),
          concepto,
          monto,
          pesoOz,
          cantidad,
          fecha: fecha(listado.hace, 7),
          registradoPor: LAURA.id,
        })),
        pagos: pagos.map(([monto, metodo, receptor, hace, hora], indice) => {
          const tipo = monto === saldo ? "completo" : "abono";
          saldo -= monto;
          const momento = fecha(hace, hora);
          return {
            id: idDemo(`${id}-pago-${indice}`),
            tipo,
            monto,
            metodo,
            fecha: momento,
            registradoEn: momento,
            registradoPor: receptor.id,
            receptorId: receptor.id,
            rolReceptor: receptor.rol,
          };
        }),
      };
    }),
  );

  // Lo cobrado hace tres días o más ya se confirmó. Lo de hace dos días está por confirmar.
  const entregas: Entrega[] = [];
  const confirmaciones: Confirmacion[] = [];
  for (const cobrador of [ANDRES, PAOLA]) {
    const tramos = [
      { id: "previa", desde: fecha(3, 23), hasta: "", dia: 3 },
      { id: "reciente", desde: fecha(2, 23), hasta: fecha(3, 23), dia: 1 },
    ];
    for (const { id, desde, hasta, dia } of tramos) {
      const partidas = registros.flatMap((registro) =>
        registro.pagos
          .filter((p) => p.receptorId === cobrador.id && p.fecha <= desde && p.fecha > hasta)
          .map((p): PartidaDinero => ({ registroId: registro.id, pagoId: p.id, monto: p.monto })),
      );
      if (!partidas.length) continue;
      const entregaId = idDemo(`entrega-${cobrador.id}-${id}`);
      entregas.push({ id: entregaId, fecha: fecha(dia, 19), autorId: cobrador.id, partidas });
      if (id === "previa") {
        confirmaciones.push({
          id: idDemo(`confirmacion-${cobrador.id}`),
          entregaId,
          fecha: fecha(dia, 20),
          autorId: LAURA.id,
          partidas,
        });
      }
    }
  }

  return {
    listados: LISTADOS.map(({ id, nombre, clase, precio, unidad = "libra", hace }) => ({
      id,
      nombre,
      clase,
      precio,
      unidad,
      creadoEn: fecha(hace, 6),
      creadoPor: LAURA.id,
    })).sort((a, b) => b.creadoEn.localeCompare(a.creadoEn)),
    personas: [...personas.values()],
    registros,
    responsables: [LAURA, ANDRES, PAOLA],
    responsableActivoId: LAURA.id,
    entregas,
    confirmaciones,
    movimientos: MOVIMIENTOS.map(([tipo, titulo, monto, hace, hora], indice): Movimiento => ({
      id: idDemo(`movimiento-${indice}`),
      tipo,
      titulo,
      monto,
      fecha: fecha(hace, hora),
    })),
  };
}
