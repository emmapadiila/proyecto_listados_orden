import { beforeAll, describe, expect, inject, it } from "vitest";
import type { Detalle } from "@/types/api";
import { calcularEstadoDinero, resumir } from "@/utils/saldos";
import { correoNuevo, crearCuenta, entrar, Navegador } from "./cliente";

let admin: Navegador;
let cobrador: Navegador;
let ajeno: Navegador;
let ids: { admin: string; cobrador: string; otro: string };

beforeAll(async () => {
  const correos = [correoNuevo("Admin"), correoNuevo("Cobrador"), correoNuevo("Ajeno")] as const;
  await Promise.all(correos.map(crearCuenta));
  admin = await entrar(correos[0]);
  await admin.ok("POST", "/api/espacios", { nombre: "Pollos de prueba", responsable: "Ada" });
  const sesion = await admin.ok("GET", "/api/auth/sesion");
  const nuevo = await admin.ok("POST", "/api/responsables", {
    nombre: "Ciro",
    rol: "Cobrador",
    correo: correos[1],
  });
  const otro = await admin.ok("POST", "/api/responsables", { nombre: "Olga", rol: "Cobrador" });
  ids = { admin: sesion.espacios[0]!.responsable.id, cobrador: nuevo.id, otro: otro.id };
  // Al entrar, la cuenta queda unida al negocio que la invitó.
  cobrador = await entrar(correos[1]);
  ajeno = await entrar(correos[2]);
  await ajeno.ok("POST", "/api/espacios", { nombre: "Otro negocio", responsable: "Eva" });
});

async function listado(datos: object = {}) {
  return admin.ok("POST", "/api/listados", { nombre: "Lista", clase: "venta", ...datos });
}
async function persona(monto = 100_000, listadoId?: string, nombre = "Ana Ríos") {
  const id = listadoId ?? (await listado()).id;
  return admin.ok("POST", `/api/listados/${id}/registros`, {
    nombre,
    productos: [{ concepto: "Pollo", monto }],
  });
}
const efectivo = (monto: number | null, receptorId = ids.admin) => ({
  monto,
  metodo: "Efectivo",
  receptorId,
});

/** Pagar todo lo que se debe, diciendo cuánto es. */
const todo = (saldo: number, receptorId?: string) => ({ ...efectivo(null, receptorId), saldo });

describe("recorrido completo", () => {
  it("del listado con precio a la confirmación del dinero", async () => {
    const lista = await listado({ nombre: "Pollos", precio: 9_500 });
    const registro = await cobrador.ok("POST", `/api/listados/${lista.id}/registros`, {
      nombre: "Carlos Pérez",
      productos: [
        { concepto: "Pollo", pesoOz: 88 },
        { concepto: "Bolsa", monto: 750 },
      ],
    });
    expect(registro).toMatchObject({ total: 53_000, debe: 53_000, estadoPago: "pendiente" });
    expect(registro.productos[0]).toMatchObject({ monto: 52_250, pesoLibras: 5, pesoOnzas: 8 });

    const abono = await cobrador.ok(
      "POST",
      `/api/registros/${registro.registroId}/pagos`,
      efectivo(20_000, ids.cobrador),
    );
    expect(abono).toMatchObject({
      tipo: "abono",
      registradoPor: ids.cobrador,
      receptorId: ids.cobrador,
      estadoEntrega: "sin_entregar",
    });
    // El administrador anota un pago que recibió el cobrador.
    const resto = await admin.ok(
      "POST",
      `/api/registros/${registro.registroId}/pagos`,
      todo(33_000, ids.cobrador),
    );
    expect(resto).toMatchObject({
      tipo: "completo",
      monto: 33_000,
      registrador: "Ada",
      receptor: "Ciro",
    });

    const registroIds = [registro.registroId];
    const entrega = await cobrador.ok("POST", "/api/entregas", { registroIds, monto: 40_000 });
    expect(entrega).toMatchObject({ total: 40_000, estado: "reportada", pagos: 2 });
    const confirmacion = await admin.ok("POST", "/api/confirmaciones", {
      registroIds,
      monto: null,
    });
    expect(confirmacion.total).toBe(53_000);
    expect(await admin.ok("GET", `/api/entregas/${entrega.entregaId}`)).toMatchObject({
      estado: "confirmada",
    });
    expect((await admin.ok("GET", `/api/listados/${lista.id}`)).resumen).toEqual({
      personas: 1,
      total: 53_000,
      pagado: 53_000,
      debe: 0,
      confirmado: 53_000,
      porConfirmar: 0,
      sinEntregar: 0,
    });
    // Entregar y confirmar no son ingresos: solo cuentan los dos pagos.
    const caja = await admin.ok("GET", "/api/movimientos?porPagina=200");
    const propios = caja.filas.filter((m) => m.listadoId === lista.id);
    expect(propios.map((m: { monto: number }) => m.monto).sort()).toEqual([20_000, 33_000]);
  });

  it("corrige dinero confirmado con ajustes, y el contrato del frontend cuadra", async () => {
    const { registroId } = await persona();
    const pago = await admin.ok("POST", `/api/registros/${registroId}/pagos`, todo(100_000));
    const anular = await admin.pedir("POST", `/api/pagos/${pago.pagoId}/anulacion`, {
      motivo: "Error",
    });
    expect([anular.estado, anular.error?.mensaje]).toEqual([
      422,
      "Este pago ya está confirmado: corrígelo con un ajuste.",
    ]);
    expect(
      await admin.ok("POST", `/api/pagos/${pago.pagoId}/ajustes`, {
        tipo: "pago",
        monto: -10_000,
        motivo: "Se anotó de más",
      }),
    ).toMatchObject({ monto: 100_000, montoNeto: 90_000, confirmado: 90_000 });

    const otra = await persona(50_000);
    const cobrado = await admin.ok(
      "POST",
      `/api/registros/${otra.registroId}/pagos`,
      todo(50_000, ids.cobrador),
    );
    await admin.ok("POST", "/api/confirmaciones", { registroIds: [otra.registroId], monto: null });
    for (const [tipo, monto] of [
      ["recepcion", -20_000],
      ["sin_entregar", -5_000],
    ] as const) {
      await admin.ok("POST", `/api/pagos/${cobrado.pagoId}/ajustes`, { tipo, monto, motivo: "x" });
    }
    const detalle = await admin.ok("GET", `/api/registros/${otra.registroId}`);
    expect(detalle).toMatchObject({ pagado: 45_000, debe: 5_000 });
    expect(detalle.ajustes).toHaveLength(2);

    // El detalle calculado por el frontend, las filas y los totales del listado dan lo mismo.
    const { filas } = await admin.ok("GET", "/api/listados?estado=todos&porPagina=200");
    for (const { id, resumen } of filas) {
      const { personas, ...totales } = resumen;
      const lista = await admin.ok("GET", `/api/listados/${id}/registros?porPagina=200`);
      expect(lista.total).toBe(personas);
      const suma = (campo: "total" | "pagado" | "debe" | "sinEntregar") =>
        lista.filas.reduce((total, fila) => total + fila[campo], 0);
      for (const campo of ["total", "pagado", "debe", "sinEntregar"] as const) {
        expect(suma(campo), campo).toBe(totales[campo]);
      }
      if (personas !== 1) continue;
      const { registroId } = lista.filas[0]!;
      const unico: Detalle = await admin.ok("GET", `/api/detalle?registroId=${registroId}`);
      expect(resumir(unico.registros, calcularEstadoDinero(unico))).toEqual(totales);
    }
  });

  it("duplica un listado sin compras, pagos ni deudas, y sin repetirlo", async () => {
    const lista = await listado({ nombre: "Original", precio: 9_500 });
    const { registroId } = await persona(40_000, lista.id);
    await admin.ok("POST", `/api/registros/${registroId}/pagos`, efectivo(10_000));
    const ruta = `/api/listados/${lista.id}/duplicado`;
    const datos = { nombre: "Copia", conPersonas: true };
    const clave = crypto.randomUUID();
    const { id } = await admin.ok("POST", ruta, datos, { clave });
    expect((await admin.ok("POST", ruta, datos, { clave })).id).toBe(id);
    expect(await admin.ok("GET", `/api/listados/${id}`)).toMatchObject({
      nombre: "Copia",
      precio: 9_500,
      resumen: { personas: 1, total: 0, pagado: 0, debe: 0 },
    });
  });

  it("el administrador configura el negocio y sus métodos de pago", async () => {
    const cambios = { moneda: "MXN", precioLibra: 9_800, notaCobro: "Nequi 300" };
    await admin.ok("PATCH", "/api/espacio", cambios);
    expect(await cobrador.ok("GET", "/api/espacio")).toMatchObject(cambios);
    await admin.ok("PATCH", "/api/espacio", { moneda: "COP", precioLibra: null });
    await admin.ok("POST", "/api/metodos", { nombre: "Datáfono" });
    const { registroId } = await persona();
    const pago = { ...efectivo(5_000), metodo: "Datáfono" };
    await admin.ok("POST", `/api/registros/${registroId}/pagos`, pago);
    expect((await admin.pedir("POST", "/api/metodos", { nombre: "datafono" })).estado).toBe(409);
  });

  it("préstamos con fecha de devolución opcional", async () => {
    const lista = await listado({ nombre: "Préstamos", clase: "prestamo" });
    const { registroId } = await persona(80_000, lista.id, "Deudor");
    await admin.ok("PUT", `/api/registros/${registroId}/devolucion`, { fecha: "2020-02-29" });
    const { filas } = await admin.ok("GET", "/api/prestamos?estado=vencidos");
    expect(filas).toMatchObject([
      { registroId, cliente: "Deudor", vencido: true, fechaDevolucion: "2020-02-29" },
    ]);
    await admin.ok("PUT", `/api/registros/${registroId}/devolucion`, { fecha: null });
    expect((await admin.ok("GET", "/api/prestamos?estado=vencidos")).total).toBe(0);
    const mala = await admin.pedir("PUT", `/api/registros/${registroId}/devolucion`, {
      fecha: "2026-02-30",
    });
    expect(mala.estado).toBe(400);
  });

  it("archivar conserva los datos y bloquea cambios hasta restaurar", async () => {
    const lista = await listado({ nombre: "Vieja" });
    const { registroId } = await persona(10_000, lista.id);
    expect((await cobrador.pedir("PUT", `/api/listados/${lista.id}/archivo`)).estado).toBe(403);
    await admin.ok("PUT", `/api/listados/${lista.id}/archivo`);
    const enLista = async (estado: string) =>
      (await admin.ok("GET", `/api/listados?estado=${estado}&porPagina=200`)).filas.some(
        ({ id }: { id: string }) => id === lista.id,
      );
    expect([await enLista("activos"), await enLista("archivados")]).toEqual([false, true]);
    const pago = await admin.pedir("POST", `/api/registros/${registroId}/pagos`, todo(10_000));
    expect([pago.estado, pago.error?.mensaje]).toEqual([
      422,
      "El listado está archivado. Restáuralo para hacer cambios.",
    ]);
    await admin.ok("DELETE", `/api/listados/${lista.id}/archivo`);
    await admin.ok("POST", `/api/registros/${registroId}/pagos`, todo(10_000));
  });

  it("edita una persona, guarda el historial y busca clientes en todo el negocio", async () => {
    const primera = await persona(30_000, undefined, "Ñoño Buscable");
    await persona(20_000, undefined, "ñono  buscable");
    const editada = await admin.ok("PUT", `/api/registros/${primera.registroId}`, {
      nombre: "Ñoño Buscable",
      productos: [{ id: primera.productos[0]!.id, concepto: "Pollo", monto: 35_000 }],
    });
    expect(editada.cambios[0]!.texto).toBe("Total: $30.000 → $35.000. Antes: Pollo ($30.000).");
    expect(editada.productos[0]!.id).toBe(primera.productos[0]!.id);
    const { filas } = await cobrador.ok("GET", "/api/clientes?q=NONO%20busc");
    expect(filas).toMatchObject([{ registros: 2, debe: 55_000 }]);
    const cliente = await cobrador.ok("GET", `/api/clientes/${filas[0]!.clienteId}`);
    expect(cliente.enListados).toHaveLength(2);
    for (const comodin of ["%25", "_", "*", "%5C"]) {
      expect((await admin.ok("GET", `/api/clientes?q=${comodin}${comodin}zz`)).total).toBe(0);
    }
  });

  it("revisa un texto de WhatsApp y lo importa completo o nada", async () => {
    const lista = await listado({ nombre: "Importada", precio: 9_500 });
    const { filas } = await admin.ok("POST", `/api/listados/${lista.id}/importaciones/revision`, {
      texto: "1. Rosa Díaz 4 libras 38.000 abono 10.000 nequi\n2. Beto Paz 20.000 ✅\n3. ???",
    });
    expect(filas.map((f: { estado: string }) => f.estado)).toEqual(["Nueva", "Nueva", "Revisar"]);
    const importables = filas.slice(0, 2).map(({ nombre, total, pagado, pesoOz, metodo }) => ({
      nombre,
      total,
      pagado,
      pesoOz,
      metodo,
    }));
    const datos = { receptorId: ids.admin, filas: importables };
    const ruta = `/api/listados/${lista.id}/importaciones` as const;
    const mala = { ...datos, filas: [...importables, { nombre: "Mal", total: 5, pagado: 9 }] };
    expect((await admin.pedir("POST", ruta, mala)).estado).toBe(400);
    expect((await admin.ok("GET", `/api/listados/${lista.id}`)).resumen.personas).toBe(0);
    const importado = await admin.ok("POST", ruta, datos);
    expect(importado.resumen).toMatchObject({ personas: 2, total: 58_000, pagado: 30_000 });
    // El pago es acumulado: importar lo mismo otra vez no cobra de nuevo.
    expect((await admin.ok("POST", ruta, datos)).resumen).toEqual(importado.resumen);
  });
});

describe("duplicados y simultaneidad", () => {
  it("dos personas cobran todo a la vez: una cobra y la otra ve el saldo nuevo", async () => {
    const { registroId } = await persona(50_000);
    const ruta = `/api/registros/${registroId}/pagos`;
    const respuestas = await Promise.all([
      admin.pedir("POST", ruta, todo(50_000)),
      cobrador.pedir("POST", ruta, todo(50_000, ids.cobrador)),
    ]);
    expect(respuestas.map(({ estado }) => estado).sort()).toEqual([201, 409]);
    expect(respuestas.find(({ error }) => error)?.error).toMatchObject({
      codigo: "saldo_cambiado",
      mensaje: "El saldo cambió: ahora debe $0. Revísalo y confirma de nuevo.",
    });
    expect((await admin.ok("GET", `/api/registros/${registroId}`)).pagado).toBe(50_000);
  });

  it("diez envíos simultáneos con la misma clave crean una sola cosa", async () => {
    const lista = await listado();
    const { registroId } = await persona();
    const productos = [{ concepto: "Pollo", monto: 1_000 }];
    const casos: [string, unknown, string][] = [
      ["/api/listados", { nombre: "Doble clic", clase: "venta" }, "id"],
      [`/api/listados/${lista.id}/registros`, { nombre: "Doble", productos }, "registroId"],
      [`/api/registros/${registroId}/pagos`, efectivo(30_000, ids.cobrador), "pagoId"],
      ["/api/entregas", { registroIds: [registroId], monto: 10_000 }, "entregaId"],
      ["/api/movimientos", { tipo: "gasto", titulo: "Hielo", monto: 500 }, "id"],
      ["/api/responsables", { nombre: "Doble", rol: "Cobrador" }, "id"],
      ["/api/espacios", { nombre: "Doble", responsable: "Eva" }, "id"],
    ];
    for (const [ruta, cuerpo, campo] of casos) {
      const clave = crypto.randomUUID();
      const quien = ruta === "/api/espacios" ? ajeno : admin;
      const respuestas = await Promise.all(
        Array.from({ length: 10 }, () => quien.pedir("POST", ruta, cuerpo, { clave })),
      );
      expect(new Set(respuestas.map(({ estado }) => estado)), ruta).toEqual(new Set([201]));
      const primera = respuestas[0]?.datos;
      expect(primera, ruta).toHaveProperty(campo, expect.any(String));
      const creados = respuestas.map(({ datos }) => (datos as Record<string, unknown>)[campo]);
      expect(new Set(creados).size, ruta).toBe(1);
      expect((await quien.pedir("POST", ruta, cuerpo, { clave: null })).error?.codigo).toBe(
        "falta_clave",
      );
    }
    expect((await admin.ok("GET", `/api/listados/${lista.id}`)).resumen.total).toBe(1_000);
    expect((await admin.ok("GET", `/api/registros/${registroId}`)).pagado).toBe(30_000);
    const responsables = await admin.ok("GET", "/api/responsables");
    expect(responsables.filter((r) => r.nombre === "Doble")).toHaveLength(1);
  });

  it("abonos simultáneos distintos nunca superan el saldo", async () => {
    const { registroId } = await persona();
    const respuestas = await Promise.all(
      Array.from({ length: 10 }, () =>
        admin.pedir("POST", `/api/registros/${registroId}/pagos`, efectivo(30_000)),
      ),
    );
    const estados = respuestas.map(({ estado }) => estado);
    expect(estados.filter((estado) => estado === 201)).toHaveLength(3);
    expect(estados.filter((estado) => estado === 422)).toHaveLength(7);
    expect((await admin.ok("GET", `/api/registros/${registroId}`)).debe).toBe(10_000);
  });
});

describe("seguridad", () => {
  const RUTAS_GET = [
    "auth/sesion",
    "espacio",
    "resumen",
    "responsables",
    "categorias",
    "listados",
    "pagos",
    "entregas",
    "confirmaciones",
    "movimientos",
    "caja?desde=2026-01-01",
    "cobradores",
    "traslados",
    "detalle?registroId=00000000-0000-4000-8000-000000000001",
    "clientes",
    "prestamos",
    "auditoria",
  ];

  it("sin sesión todo responde 401, también con una sesión falsificada", async () => {
    const falso = new Navegador();
    for (const [nombre] of admin.cookies) falso.cookies.set(nombre, "base64-eyJhIjoxfQ");
    for (const quien of [new Navegador(), falso]) {
      for (const ruta of RUTAS_GET) {
        expect((await quien.pedir("GET", `/api/${ruta}`)).estado, ruta).toBe(401);
      }
      const alta = { nombre: "X", clase: "venta" };
      expect((await quien.pedir("POST", "/api/listados", alta)).estado).toBe(401);
    }
  });

  it("otro negocio no puede ver ni tocar nada", async () => {
    const lista = await listado();
    const { registroId, clienteId } = await persona(50_000, lista.id);
    const pago = await admin.ok(
      "POST",
      `/api/registros/${registroId}/pagos`,
      efectivo(10_000, ids.cobrador),
    );
    const productos = [{ concepto: "Pollo", monto: 1 }];
    const sesion = await ajeno.ok("GET", "/api/auth/sesion");
    ajeno.espacioId = sesion.espacios[0]!.id;
    const yo = sesion.espacios[0]!.responsable.id;
    const intentos: [string, string, unknown?][] = [
      ["GET", `listados/${lista.id}`],
      ["GET", `listados/${lista.id}/registros`],
      ["GET", `registros/${registroId}`],
      ["GET", `clientes/${clienteId}`],
      ["GET", `detalle?registroId=${registroId}`],
      ["GET", `detalle?clienteId=${clienteId}`],
      ["POST", `listados/${lista.id}/duplicado`, { nombre: "Copia", conPersonas: true }],
      ["GET", `pagos/${pago.pagoId}`],
      ["PATCH", `listados/${lista.id}`, { nombre: "Mío" }],
      ["PUT", `listados/${lista.id}/archivo`],
      ["POST", `listados/${lista.id}/registros`, { nombre: "X", productos }],
      ["PUT", `registros/${registroId}`, { nombre: "X", productos }],
      ["POST", `registros/${registroId}/pagos`, efectivo(1, yo)],
      ["PUT", `registros/${registroId}/devolucion`, { fecha: null }],
      ["POST", `pagos/${pago.pagoId}/anulacion`, { motivo: "x" }],
      ["POST", `pagos/${pago.pagoId}/ajustes`, { tipo: "pago", monto: -1, motivo: "x" }],
      ["POST", "entregas", { registroIds: [registroId], monto: null }],
      ["POST", "confirmaciones", { registroIds: [registroId], monto: null }],
      ["PATCH", `responsables/${ids.cobrador}`, { rol: "Administrador" }],
      ["POST", `listados/${lista.id}/importaciones/revision`, { texto: "Ana 5.000" }],
    ];
    for (const [metodo, ruta, cuerpo] of intentos) {
      const { estado, datos } = await ajeno.pedir(metodo, `/api/${ruta}`, cuerpo);
      expect([403, 404], `${metodo} ${ruta} → ${estado}`).toContain(estado);
      expect(datos).toBeUndefined();
    }
    expect((await ajeno.ok("GET", "/api/listados?estado=todos")).filas).toEqual([]);
    expect(await ajeno.ok("POST", "/api/dinero", { registroIds: [registroId] })).toEqual([]);
    expect(await ajeno.ok("POST", "/api/dinero", { cobradorId: ids.cobrador })).toEqual([]);
    const metodo = await admin.ok("POST", "/api/metodos", { nombre: "Bre-B" });
    const cambio = { nombre: "Mío", activo: false };
    expect((await ajeno.pedir("PUT", `/api/metodos/${metodo.id}`, cambio)).estado).toBe(404);
    const { metodos } = await ajeno.ok("GET", "/api/espacio");
    expect(metodos.map(({ nombre }: { nombre: string }) => nombre)).not.toContain("Bre-B");

    // Pedir a la fuerza el espacio ajeno tampoco sirve.
    const espacioAdmin = (await admin.ok("GET", "/api/auth/sesion")).espacios[0]!.id;
    const forzado = { cabeceras: { "x-espacio-id": espacioAdmin } };
    expect((await ajeno.pedir("GET", "/api/espacio", undefined, forzado)).estado).toBe(403);
    expect((await admin.ok("GET", `/api/registros/${registroId}`)).pagado).toBe(10_000);
  });

  it("un cobrador no hace lo que corresponde a un administrador", async () => {
    const { registroId } = await persona();
    const pago = await admin.ok(
      "POST",
      `/api/registros/${registroId}/pagos`,
      efectivo(10_000, ids.cobrador),
    );
    const intentos: [string, string, unknown?][] = [
      ["GET", "auditoria"],
      ["PATCH", "espacio", { nombre: "X" }],
      ["POST", "metodos", { nombre: "X" }],
      ["POST", "responsables", { nombre: "X", rol: "Administrador" }],
      ["PATCH", `responsables/${ids.cobrador}`, { rol: "Administrador" }],
      ["POST", `registros/${registroId}/pagos`, efectivo(1_000, ids.admin)],
      ["POST", `registros/${registroId}/pagos`, efectivo(1_000, ids.otro)],
      ["POST", "confirmaciones", { registroIds: [registroId], monto: null }],
      ["POST", `pagos/${pago.pagoId}/anulacion`, { motivo: "x" }],
      ["POST", `pagos/${pago.pagoId}/ajustes`, { tipo: "pago", monto: -1, motivo: "x" }],
    ];
    for (const [metodo, ruta, cuerpo] of intentos) {
      const { estado } = await cobrador.pedir(metodo, `/api/${ruta}`, cuerpo);
      expect(estado, `${metodo} ${ruta}`).toBe(403);
    }
  });

  it("la API directa de Supabase tampoco deja saltarse las reglas", async () => {
    const { supabase, publica } = inject("entorno");
    const cookie = [...cobrador.cookies]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, valor]) => decodeURIComponent(valor))
      .join("");
    const { access_token } = JSON.parse(
      Buffer.from(cookie.replace("base64-", ""), "base64url").toString(),
    );
    const directo = (metodo: string, ruta: string, cuerpo?: object, token = access_token) =>
      fetch(`${supabase}/rest/v1/${ruta}`, {
        method: metodo,
        headers: {
          apikey: publica,
          ...(token && { authorization: `Bearer ${token}` }),
          "content-type": "application/json",
        },
        body: cuerpo && JSON.stringify(cuerpo),
      });
    expect((await directo("GET", "pagos?select=id")).status).toBe(200);
    for (const tabla of ["pagos", "ajustes", "entregas", "productos", "auditoria", "listados"]) {
      expect((await directo("DELETE", `${tabla}?id=not.is.null`)).status, tabla).toBe(403);
      expect((await directo("POST", tabla, {})).status, tabla).toBe(403);
      expect((await directo("GET", `${tabla}?select=id`, undefined, "")).status, tabla).toBe(401);
    }
    const ascenso = await directo("PATCH", `responsables?id=eq.${ids.cobrador}`, {
      rol: "Administrador",
    });
    expect(ascenso.status).toBeLessThan(300);
    const responsables = await admin.ok("GET", "/api/responsables");
    expect(responsables.find((r) => r.id === ids.cobrador)?.rol).toBe("Cobrador");
  });

  it("rechaza otros orígenes, formatos y datos no válidos", async () => {
    const alta = { nombre: "X", clase: "venta" };
    const con = (cabeceras: Record<string, string>) => ({ cabeceras });
    const pedir = async (cuerpo: unknown, opciones = {}) =>
      (await admin.pedir("POST", "/api/listados", cuerpo, opciones)).estado;
    expect(await pedir(alta, con({ origin: "https://ejemplo.invalid" }))).toBe(403);
    expect(await pedir(alta, con({ origin: "null" }))).toBe(403);
    expect(await pedir(alta, con({ "content-type": "text/plain" }))).toBe(415);
    expect(await pedir("{mal")).toBe(400);
    expect(await pedir({ ...alta, creadoPor: ids.cobrador })).toBe(400);
    expect(await pedir({ ...alta, nombre: "a\0b" })).toBe(400);
    expect(await pedir({ ...alta, precio: 10.5 })).toBe(400);

    const { registroId } = await persona();
    const ruta = `/api/registros/${registroId}/pagos`;
    const sinMonto: Partial<ReturnType<typeof efectivo>> = efectivo(null);
    delete sinMonto.monto;
    for (const cuerpo of [
      sinMonto,
      efectivo(null),
      efectivo(0),
      efectivo(-5),
      efectivo(1.5),
      { ...efectivo(5), monto: "5" },
      { ...efectivo(5), metodo: "Bitcoin" },
      { ...efectivo(5), registradoPor: ids.otro },
      { ...efectivo(5), fecha: "2999-01-01T00:00:00Z" },
    ]) {
      expect((await admin.pedir("POST", ruta, cuerpo)).estado, JSON.stringify(cuerpo)).toBe(400);
    }
    expect((await admin.pedir("GET", "/api/listados/no-es-un-id")).estado).toBe(404);
    expect((await admin.pedir("GET", "/api/listados?porPagina=5000")).estado).toBe(400);
    expect((await admin.ok("GET", "/api/listados?pagina=9999")).filas).toEqual([]);
  });

  it("rechazar un envío muy grande no corta las solicitudes siguientes", async () => {
    const grande = { nombre: "X", clase: "venta", relleno: "x".repeat(3_000_000) };
    const nadie = new Navegador();
    await Promise.all(
      Array.from({ length: 6 }, async () => {
        for (let vuelta = 0; vuelta < 3; vuelta++) {
          expect((await admin.pedir("POST", "/api/listados", grande)).estado).toBe(413);
          await admin.ok("GET", "/api/espacio");
          expect((await nadie.pedir("POST", "/api/listados", grande)).estado).toBe(401);
          await admin.ok("GET", "/api/espacio");
        }
      }),
    );
  });

  it("la cookie es inaccesible para scripts y nada se guarda en caché", async () => {
    const correo = correoNuevo("Cookie");
    await crearCuenta(correo);
    const { cabeceras } = await new Navegador().pedir("POST", "/api/auth/sesion", {
      correo,
      clave: "clave-de-prueba-1",
    });
    const cookies = cabeceras.getSetCookie();
    expect(cookies.length).toBeGreaterThan(0);
    for (const cookie of cookies) expect(cookie).toMatch(/HttpOnly/i);
    for (const cookie of cookies) expect(cookie).toMatch(/SameSite=lax/i);
    expect(cabeceras.get("cache-control")).toBe("private, no-store");
  });

  it("desactivar a alguien le quita el acceso al instante, y queda en la auditoría", async () => {
    const ruta = `/api/responsables/${ids.cobrador}`;
    await admin.ok("PATCH", ruta, { activo: false });
    expect((await cobrador.pedir("GET", "/api/espacio")).estado).toBe(403);
    await admin.ok("PATCH", ruta, { activo: true });
    await cobrador.ok("GET", "/api/espacio");
    const { filas } = await admin.ok("GET", `/api/auditoria?filaId=${ids.cobrador}`);
    expect(filas[0]).toMatchObject({ autor: "Ada" });
    const ultimo = await admin.pedir("PATCH", `/api/responsables/${ids.admin}`, {
      rol: "Cobrador",
    });
    expect([ultimo.estado, ultimo.error?.mensaje]).toEqual([
      422,
      "Debe quedar al menos un administrador con cuenta.",
    ]);
  });
});
