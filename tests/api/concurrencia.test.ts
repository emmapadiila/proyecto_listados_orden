import { expect, it } from "vitest";
import { correoNuevo, crearCuenta, entrar, Navegador, type Respuesta } from "./cliente";

it("importar, pagar, entregar, confirmar, editar y archivar a la vez deja las cuentas cuadradas", async () => {
  const correo = correoNuevo("Mezcla");
  await crearCuenta(correo);
  const admin = await entrar(correo);
  await admin.ok("POST", "/api/espacios", { nombre: "Mezcla", responsable: "Ada" });
  const yo = (await admin.ok("GET", "/api/auth/sesion")).espacios[0]!.responsable.id;
  const cobrador = (
    await admin.ok("POST", "/api/responsables", { nombre: "Ciro", rol: "Cobrador" })
  ).id;
  const { id: lista } = await admin.ok("POST", "/api/listados", { nombre: "L", clase: "venta" });
  const registros: string[] = [];
  for (let i = 0; i < 6; i++) {
    const { registroId } = await admin.ok("POST", `/api/listados/${lista}/registros`, {
      nombre: `P${i}`,
      productos: [{ concepto: "Pollo", monto: 100_000 }],
    });
    registros.push(registroId);
  }

  const filas = registros.map((_, i) => ({ nombre: `P${i}`, total: 100_000, pagado: 40_000 }));
  const respuestas: Respuesta[] = [];
  const enviar = async (quien: Navegador, metodo: string, ruta: string, cuerpo?: unknown) =>
    respuestas.push(await quien.pedir(metodo, `/api/${ruta}`, cuerpo));
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    await Promise.all([
      enviar(admin, "POST", `listados/${lista}/importaciones`, { receptorId: cobrador, filas }),
      enviar(admin, "POST", `listados/${lista}/importaciones`, {
        receptorId: cobrador,
        filas: filas.toReversed(),
      }),
      ...registros.map((id, i) =>
        enviar(admin, "POST", `registros/${id}/pagos`, {
          monto: 15_000,
          metodo: "Nequi",
          receptorId: i % 2 ? yo : cobrador,
        }),
      ),
      enviar(admin, "POST", "entregas", { registroIds: registros, monto: 20_000 }),
      enviar(admin, "POST", "entregas", { registroIds: registros.toReversed(), monto: null }),
      enviar(admin, "POST", "confirmaciones", { registroIds: registros, monto: 30_000 }),
      enviar(admin, "PUT", `registros/${registros[0]}`, {
        nombre: "P0",
        productos: [{ concepto: "Pollo", monto: 60_000 }],
      }),
      // Archivar rechaza casi todo lo demás: en las otras vueltas compiten las operaciones de dinero.
      ...(vuelta % 2
        ? [
            enviar(admin, "PUT", `listados/${lista}/archivo`),
            enviar(admin, "DELETE", `listados/${lista}/archivo`),
          ]
        : []),
    ]);
    await admin.ok("DELETE", `/api/listados/${lista}/archivo`);
  }

  // Se puede rechazar por una regla, pero nunca fallar ni pedir que se reintente.
  const estados = respuestas.map(({ estado }) => estado);
  expect(estados.filter((estado) => ![200, 201, 422].includes(estado))).toEqual([]);
  expect(estados.filter((estado) => estado < 300).length).toBeGreaterThan(20);

  const { resumen } = await admin.ok("GET", `/api/listados/${lista}`);
  expect(resumen.confirmado + resumen.porConfirmar + resumen.sinEntregar).toBe(resumen.pagado);
  const pagos = (await admin.ok("GET", `/api/pagos?listadoId=${lista}&porPagina=200`)).filas;
  for (const { confirmado, porConfirmar, sinEntregar } of pagos) {
    expect(Math.min(confirmado, porConfirmar, sinEntregar)).toBeGreaterThanOrEqual(0);
  }
  for (const { debe } of (await admin.ok("GET", `/api/listados/${lista}/registros`)).filas) {
    expect(debe).toBeGreaterThanOrEqual(0);
  }
});
