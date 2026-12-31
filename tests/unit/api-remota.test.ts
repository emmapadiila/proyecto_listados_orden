import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiRemota } from "@/cliente/api-remota";
import { sesionRemota } from "@/cliente/sesion-remota";
import { codigoDe } from "@/utils/errores";

interface Llamada {
  metodo: string;
  ruta: string;
  cuerpo: unknown;
  cabeceras: Record<string, string>;
}

let llamadas: Llamada[];
let respuestas: (Response | Error)[];
const ok = (datos: unknown, estado = 200) => Response.json({ datos }, { status: estado });
const fallo = (estado: number, codigo: string, campos?: Record<string, string>) =>
  Response.json({ error: { codigo, mensaje: "Mensaje.", campos } }, { status: estado });
const clave = (indice: number) => llamadas[indice]?.cabeceras["Idempotency-Key"];
const gasto = { tipo: "gasto", titulo: "Hielo", monto: 5_000 } as const;

beforeEach(() => {
  llamadas = [];
  respuestas = [];
  const almacen = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (nombre: string) => almacen.get(nombre) ?? null,
    setItem: (nombre: string, valor: string) => almacen.set(nombre, valor),
    removeItem: (nombre: string) => almacen.delete(nombre),
  });
  vi.stubGlobal("fetch", async (ruta: string, opciones: RequestInit) => {
    llamadas.push({
      metodo: opciones.method!,
      ruta,
      cuerpo: opciones.body ? JSON.parse(opciones.body as string) : undefined,
      cabeceras: opciones.headers as Record<string, string>,
    });
    const respuesta = respuestas.shift() ?? ok({ id: "x" });
    if (respuesta instanceof Error) throw respuesta;
    return respuesta;
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("solicitudes repetidas", () => {
  it("reutiliza la clave si no se sabe si se guardó", async () => {
    respuestas = [new TypeError("red"), fallo(503, "reintentar"), ok({ id: "x" }, 201)];
    const error = await apiRemota.registrarMovimiento(gasto).catch((e: unknown) => e);
    expect(codigoDe(error)).toBe("sin_conexion");
    await expect(apiRemota.registrarMovimiento(gasto)).rejects.toThrow("Mensaje.");
    await apiRemota.registrarMovimiento(gasto);
    expect(clave(0)).toMatch(/^[\da-f-]{36}$/);
    expect([clave(1), clave(2)]).toEqual([clave(0), clave(0)]);
  });

  it("usa una clave nueva tras un resultado seguro o con otro contenido", async () => {
    respuestas = [ok({ id: "x" }, 201), fallo(422, "regla_incumplida"), new TypeError("red")];
    await apiRemota.registrarMovimiento(gasto);
    await apiRemota.registrarMovimiento(gasto).catch(() => undefined);
    await apiRemota.registrarMovimiento(gasto).catch(() => undefined);
    await apiRemota.registrarMovimiento({ ...gasto, monto: 6_000 });
    expect(new Set([clave(0), clave(1), clave(2), clave(3)]).size).toBe(4);
  });

  it("no confunde un reintento con un cobro igual hecho más tarde", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    respuestas = [new TypeError("red")];
    await apiRemota.registrarMovimiento(gasto).catch(() => undefined);
    vi.setSystemTime(Date.now() + 11 * 60_000);
    await apiRemota.registrarMovimiento(gasto);
    expect(clave(1)).not.toBe(clave(0));
  });

  it("consultar el dinero disponible no es una creación: no lleva clave", async () => {
    await apiRemota.consultarDinero({ registroIds: ["r"] });
    expect(llamadas[0]).toMatchObject({ metodo: "POST", ruta: "/api/dinero" });
    expect(clave(0)).toBeUndefined();
  });

  it("no envía claves con las contraseñas ni en las lecturas", async () => {
    respuestas = [ok({}), ok({})];
    await sesionRemota.iniciar({ correo: "a@b.co", clave: "secreta" });
    await apiRemota.obtenerNegocio();
    expect([clave(0), clave(1)]).toEqual([undefined, undefined]);
  });
});

describe("traducción a los endpoints", () => {
  const casos: [string, () => Promise<unknown>, string, string, unknown?][] = [
    [
      "pago",
      () =>
        apiRemota.registrarPago("r", {
          monto: null,
          saldo: 9_000,
          metodo: "Nequi",
          receptorId: "q",
        }),
      "POST",
      "/api/registros/r/pagos",
      { monto: null, saldo: 9_000, metodo: "Nequi", receptorId: "q" },
    ],
    [
      "entrega",
      () => apiRemota.registrarEntrega({ accion: "entregar", registroIds: ["r"], monto: 5 }),
      "POST",
      "/api/entregas",
      { registroIds: ["r"], monto: 5 },
    ],
    [
      "confirmación",
      () => apiRemota.registrarEntrega({ accion: "confirmar", registroIds: ["r"], monto: null }),
      "POST",
      "/api/confirmaciones",
      { registroIds: ["r"], monto: null },
    ],
    ["archivo", () => apiRemota.archivarListado("l", true), "PUT", "/api/listados/l/archivo"],
    ["restaurar", () => apiRemota.archivarListado("l", false), "DELETE", "/api/listados/l/archivo"],
    [
      "anulación",
      () => apiRemota.anular("entrega", "e", "Error"),
      "POST",
      "/api/entregas/e/anulacion",
      { motivo: "Error" },
    ],
    [
      "responsable",
      () => apiRemota.guardarResponsable({ id: "s", nombre: "Ana", rol: "Cobrador", activo: true }),
      "PATCH",
      "/api/responsables/s",
      { nombre: "Ana", rol: "Cobrador", activo: true, correo: null },
    ],
    [
      "personas filtradas",
      () =>
        apiRemota.listarRegistros("l", {
          q: "Ñoño & co",
          estado: "deben",
          metodoId: "",
          pagina: 2,
        }),
      "GET",
      "/api/listados/l/registros?q=%C3%91o%C3%B1o+%26+co&estado=deben&pagina=2",
    ],
    [
      "duplicado",
      () => apiRemota.duplicarListado("l", { nombre: "Copia", conPersonas: true }),
      "POST",
      "/api/listados/l/duplicado",
      { nombre: "Copia", conPersonas: true },
    ],
    [
      "todo el dinero de un cobrador",
      () => apiRemota.registrarEntrega({ accion: "confirmar", cobradorId: "c", monto: null }),
      "POST",
      "/api/confirmaciones",
      { cobradorId: "c", monto: null },
    ],
    [
      "configuración",
      () => apiRemota.configurarNegocio({ precioLibra: null }),
      "PATCH",
      "/api/espacio",
      { precioLibra: null },
    ],
    [
      "método",
      () => apiRemota.guardarMetodo({ id: "m", nombre: "Nequi", activo: false }),
      "PUT",
      "/api/metodos/m",
      { nombre: "Nequi", activo: false },
    ],
    [
      "categoría",
      () => apiRemota.guardarCategoria({ nombre: "Pollos" }),
      "POST",
      "/api/categorias",
      { nombre: "Pollos" },
    ],
  ];
  it.each(casos)("%s", async (_, operacion, metodo, ruta, cuerpo) => {
    await operacion();
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0]).toMatchObject({ metodo, ruta });
    expect(llamadas[0]?.cuerpo).toEqual(cuerpo);
  });

  it("al quitar la fecha de devolución la borra aparte", async () => {
    const datos = { nombre: "Ana", productos: [{ concepto: "Préstamo", monto: 1 }] };
    await apiRemota.guardarPersona("l", { ...datos, registroId: "r", fechaDevolucion: null });
    expect(llamadas.map(({ metodo, ruta }) => `${metodo} ${ruta}`)).toEqual([
      "PUT /api/registros/r",
      "PUT /api/registros/r/devolucion",
    ]);
    expect(llamadas[1]?.cuerpo).toEqual({ fecha: null });
  });

  it("muestra el mensaje de la API tal cual, sin repetir el del campo", async () => {
    respuestas = [fallo(400, "datos_invalidos", { titulo: "Mensaje." })];
    await expect(apiRemota.registrarMovimiento(gasto)).rejects.toThrow(/^Mensaje\.$/);
  });
});

describe("lecturas que ya no interesan", () => {
  const nuncaResponde = () =>
    vi.stubGlobal(
      "fetch",
      (_: string, { signal }: RequestInit) =>
        new Promise((_resolver, rechazar) => {
          signal!.addEventListener("abort", () => rechazar(signal!.reason));
        }),
    );

  it("al cancelar, corta la solicitud y no lo presenta como falta de conexión", async () => {
    nuncaResponde();
    const control = new AbortController();
    const lectura = apiRemota.listarPagos({ q: "kev" }, control.signal).catch((e: unknown) => e);
    control.abort();
    const error = await lectura;
    expect(error).toBe(control.signal.reason);
    expect(codigoDe(error)).toBeUndefined();
  });

  it("al cambiar el filtro, TanStack Query cancela la lectura del anterior", async () => {
    nuncaResponde();
    const senales: AbortSignal[] = [];
    const cache = new QueryClient();
    const opciones = (q: string) => ({
      queryKey: ["pagos", q],
      queryFn: ({ signal }: { signal: AbortSignal }) => {
        senales.push(signal);
        return apiRemota.listarPagos({ q }, signal);
      },
      retry: false,
    });
    const lista = new QueryObserver(cache, opciones("kev"));
    const cerrar = lista.subscribe(() => undefined);
    lista.setOptions(opciones("kevin"));
    expect(senales.map(({ aborted }) => aborted)).toEqual([true, false]);
    cerrar();
    expect(senales[1]?.aborted).toBe(true);
  });
});

describe("negocio elegido", () => {
  const sesion = {
    usuario: { correo: "a@b.co" },
    espacios: [
      { id: "uno", nombre: "Uno", responsable: { rol: "Cobrador" } },
      { id: "dos", nombre: "Dos", responsable: { rol: "Administrador" } },
    ],
  };

  it("elige uno si hay varios y repite la lectura", async () => {
    respuestas = [fallo(400, "falta_espacio"), ok(sesion), ok({ id: "uno" })];
    await expect(apiRemota.obtenerNegocio()).resolves.toEqual({ id: "uno" });
    expect(llamadas[2]?.cabeceras["X-Espacio-Id"]).toBe("uno");
  });

  it("olvida el de otra cuenta y avisa si no queda ninguno", async () => {
    sesionRemota.elegirNegocio("ajeno");
    respuestas = [fallo(403, "sin_espacio"), ok({ ...sesion, espacios: [] })];
    const error = await apiRemota.obtenerNegocio().catch((e: unknown) => e);
    expect(codigoDe(error)).toBe("sin_espacio");
    expect(localStorage.getItem("cifra-negocio")).toBeNull();
  });

  it("al cerrar sesión lo olvida, y no finge el cierre si falla", async () => {
    sesionRemota.elegirNegocio("dos");
    respuestas = [new TypeError("red"), new Response(null, { status: 204 })];
    await expect(sesionRemota.cerrar()).rejects.toThrow("No hay conexión");
    expect(localStorage.getItem("cifra-negocio")).toBe("dos");
    await sesionRemota.cerrar();
    expect(localStorage.getItem("cifra-negocio")).toBeNull();
  });
});
