import { expect, it } from "vitest";
import { conIdsActuales, idDemo } from "@/mocks/id-demo";
import { crearSemilla } from "@/mocks/semilla";
import { id } from "@/validations/comunes";

it("los datos de ejemplo usan identificadores como los de PostgreSQL", () => {
  const semilla = crearSemilla();
  const todos = [...semilla.listados, ...semilla.responsables, ...semilla.registros];
  expect(todos.length).toBeGreaterThan(10);
  for (const fila of todos) expect(id.safeParse(fila.id).success, fila.id).toBe(true);
  expect(new Set(todos.map((fila) => fila.id)).size).toBe(todos.length);
});

it("lo que alguien guardó con los identificadores anteriores no se pierde", () => {
  const propio = crypto.randomUUID();
  const guardado = {
    listados: [{ id: "pollos-2", nombre: "pollos-2", creadoPor: "laura" }],
    registros: [{ id: propio, listadoId: "pollos-2", pagos: [{ id: "x-pago-0", monto: 5 }] }],
  };
  const leido = JSON.parse(JSON.stringify(guardado), conIdsActuales);
  expect(leido).toEqual({
    // El nombre no es un identificador y no se toca.
    listados: [{ id: idDemo("pollos-2"), nombre: "pollos-2", creadoPor: idDemo("laura") }],
    registros: [
      { id: propio, listadoId: idDemo("pollos-2"), pagos: [{ id: idDemo("x-pago-0"), monto: 5 }] },
    ],
  });
  // Leerlo otra vez no lo cambia.
  expect(JSON.parse(JSON.stringify(leido), conIdsActuales)).toEqual(leido);
});

it("cada parte del identificador aporta algo", () => {
  const partes = idDemo("pollos-2").replaceAll("-", "").match(/.{8}/g)!;
  expect(new Set(partes).size).toBe(4);
});
