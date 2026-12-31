/** Lo que se ve mientras un pago viaja: baja al instante, y un rechazo solo deshace el suyo. */
import { InfiniteQueryObserver, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/config/api";
import { crearCache } from "@/hooks/cache";
import { cobrar, cobrosDe, descartarCobro } from "@/hooks/cobros";
import type { FilaRegistro, Pagina } from "@/types/api";
import { filaConCobros } from "@/utils/cobros";
import { ErrorCifra } from "@/utils/errores";
import { paginaSiguiente, type PaginasRegistros } from "@/utils/paginas";

vi.mock("@/config/api", () => ({ api: { listarRegistros: vi.fn(), registrarPago: vi.fn() } }));

const LISTADO = "l1";
const TOTAL = 50_000;
/** Lo que tarda el servidor: guarda a la mitad y la respuesta llega al final. */
const VIAJE = 100;

let servidor: Record<string, number>;
let fallos: ErrorCifra[];
let pagosVistos: { registroId: string; monto: number }[];
let cache: QueryClient;
let cerrar: () => void;
let avisos: [string, string?][];
let vistos: number[];
let lista: InfiniteQueryObserver<Pagina<FilaRegistro>, Error, PaginasRegistros>;

const esperar = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const pausa = (ms: number) => new Promise((seguir) => setTimeout(seguir, ms));

const debeEnPantalla = (id: string) => {
  const leida = lista
    .getCurrentResult()
    .data?.pages.flatMap(({ filas }) => filas)
    .find(({ registroId }) => registroId === id);
  return leida && filaConCobros(leida, cobrosDe(cache)).debe;
};
const pagar = (registroId: string, monto: number, extra: { id?: string; base?: number } = {}) =>
  void cobrar(
    cache,
    {
      registroId,
      listadoId: LISTADO,
      cliente: registroId,
      monto,
      base: debeEnPantalla(registroId)!,
      datos: { monto, metodo: "Efectivo", receptorId: "x" },
      ...extra,
    },
    (...aviso) => avisos.push(aviso),
  );

beforeEach(async () => {
  vi.useFakeTimers();
  servidor = { ana: 0, beto: 0 };
  fallos = [];
  avisos = [];
  vistos = [];
  pagosVistos = [];
  vi.mocked(api.listarRegistros).mockImplementation(async (_, filtro) => {
    const filas = Object.entries(servidor)
      .filter(([id]) => !filtro?.registroId || filtro.registroId === id)
      .map(([id, pagado]) => ({
        registroId: id,
        total: TOTAL,
        pagado,
        debe: TOTAL - pagado,
        estadoPago: pagado ? "parcial" : "pendiente",
      })) as FilaRegistro[];
    await pausa(20);
    return { filas, total: filas.length, pagina: 1, porPagina: 50 };
  });
  vi.mocked(api.registrarPago).mockImplementation(async (registroId, { monto }) => {
    await pausa(VIAJE / 2);
    const fallo = fallos.shift();
    if (!fallo) {
      servidor[registroId]! += monto!;
      pagosVistos.push({ registroId, monto: monto! });
    }
    await pausa(VIAJE / 2);
    if (fallo) throw fallo;
  });
  cache = crearCache(() => undefined);
  lista = new InfiniteQueryObserver(cache, {
    queryKey: ["registros", LISTADO, {}] as QueryKey,
    queryFn: ({ pageParam }) => api.listarRegistros(LISTADO, { pagina: pageParam as number }),
    initialPageParam: 1 as unknown,
    getNextPageParam: paginaSiguiente,
  });
  const anotar = () => {
    const debe = debeEnPantalla("ana");
    if (debe !== undefined && debe !== vistos.at(-1)) vistos.push(debe);
  };
  const dejarLista = lista.subscribe(anotar);
  const dejarCache = cache.getQueryCache().subscribe(anotar);
  cerrar = () => (dejarLista(), dejarCache());
  await esperar(50);
});
afterEach(() => {
  cerrar();
  cache.clear();
  vi.useRealTimers();
});

const RECHAZO = new ErrorCifra("regla_incumplida", "No se pudo.");

describe("éxito", () => {
  it("el saldo baja antes de que responda el servidor y no salta al confirmarse", async () => {
    pagar("ana", 10_000);
    await esperar(0);
    expect(debeEnPantalla("ana")).toBe(40_000);
    expect(servidor.ana).toBe(0);
    expect(avisos).toEqual([]);
    await esperar(500);
    expect(debeEnPantalla("ana")).toBe(40_000);
    expect(vistos).toEqual([50_000, 40_000]);
    expect(avisos).toEqual([["Abono de $10.000 registrado."]]);
    expect(cobrosDe(cache)).toEqual([]);
  });

  it("una relectura que ya incluye el pago no lo descuenta dos veces", async () => {
    pagar("ana", 10_000);
    await esperar(60); // Guardado en el servidor; la respuesta aún no llega.
    void lista.refetch();
    await esperar(30);
    expect(cobrosDe(cache)).toHaveLength(1);
    expect(debeEnPantalla("ana")).toBe(40_000);
    await esperar(500);
    expect(vistos).toEqual([50_000, 40_000]);
  });
});

describe("rechazo", () => {
  it("devuelve el saldo, explica por qué y conserva el pago para revisarlo", async () => {
    fallos = [RECHAZO];
    pagar("ana", 10_000);
    await esperar(0);
    expect(debeEnPantalla("ana")).toBe(40_000);
    await esperar(500);
    expect(debeEnPantalla("ana")).toBe(50_000);
    expect(avisos).toEqual([["No se guardó el pago de ana.", "error"]]);
    const [cobro] = cobrosDe(cache);
    expect(cobro).toMatchObject({
      estado: "fallido",
      error: { mensaje: "No se pudo.", reintentable: false },
    });
    descartarCobro(cache, cobro!.id);
    expect(cobrosDe(cache)).toEqual([]);
  });

  it("no borra los pagos de otras personas ni los que otro usuario hizo mientras tanto", async () => {
    fallos = [RECHAZO];
    pagar("ana", 10_000);
    pagar("beto", 5_000);
    servidor.ana = 7_000; // Otro cobrador, desde otro teléfono.
    await esperar(500);
    expect(debeEnPantalla("ana")).toBe(43_000);
    expect(debeEnPantalla("beto")).toBe(45_000);
    expect(servidor).toEqual({ ana: 7_000, beto: 5_000 });
  });
});

describe("varios pagos a la misma persona", () => {
  it("se ven todos enseguida y se envían en orden, de uno en uno", async () => {
    pagar("ana", 10_000);
    await esperar(0);
    pagar("ana", 5_000);
    await esperar(0);
    expect(debeEnPantalla("ana")).toBe(35_000);
    expect(api.registrarPago).toHaveBeenCalledTimes(1);
    await esperar(1_000);
    expect(pagosVistos.map(({ monto }) => monto)).toEqual([10_000, 5_000]);
    expect(vistos).toEqual([50_000, 40_000, 35_000]);
  });

  it.each([
    ["el primero", [RECHAZO], 45_000],
    ["los dos", [RECHAZO, RECHAZO], 50_000],
  ])("si falla %s, el saldo queda como en el servidor", async (_, plan, final) => {
    fallos = [...plan];
    pagar("ana", 10_000);
    await esperar(0);
    pagar("ana", 5_000);
    await esperar(1_000);
    expect(debeEnPantalla("ana")).toBe(final);
    expect(TOTAL - servidor.ana!).toBe(final);
  });

  it("si falla el segundo, el primero se conserva", async () => {
    pagar("ana", 10_000);
    await esperar(0);
    pagar("ana", 5_000);
    await esperar(110);
    fallos = [RECHAZO];
    await esperar(1_000);
    expect(debeEnPantalla("ana")).toBe(40_000);
  });
});

describe("reintento", () => {
  it("tras un corte se puede repetir el mismo pago, y se guarda una vez", async () => {
    fallos = [new ErrorCifra("sin_conexion", "Sin red.")];
    pagar("ana", 10_000);
    await esperar(500);
    const [fallido] = cobrosDe(cache);
    expect(fallido?.error?.reintentable).toBe(true);
    void cobrar(cache, fallido!, (...aviso) => avisos.push(aviso));
    await esperar(0);
    expect(cobrosDe(cache)).toMatchObject([{ id: fallido!.id, estado: "guardando" }]);
    expect(debeEnPantalla("ana")).toBe(40_000);
    await esperar(500);
    expect(pagosVistos).toHaveLength(1);
    expect(debeEnPantalla("ana")).toBe(40_000);
    expect(cobrosDe(cache)).toEqual([]);
    // Se envía exactamente lo mismo: por eso `peticiones.ts` repite la clave de idempotencia.
    const [primera, segunda] = vi.mocked(api.registrarPago).mock.calls;
    expect(segunda).toEqual(primera);
  });
});
