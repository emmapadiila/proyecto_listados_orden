import { InfiniteQueryObserver, type QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/config/api";
import { crearCache, refrescar, SIN_CANCELAR } from "@/hooks/cache";
import type { FilaRegistro, Pagina } from "@/types/api";
import { paginaSiguiente, type PaginasRegistros } from "@/utils/paginas";

/**
 * Un servidor con saldos que cambian y respuestas que tardan lo que diga cada prueba.
 * Cada lectura devuelve lo que había al pedirla, aunque llegue más tarde.
 */
vi.mock("@/config/api", () => ({ api: { listarRegistros: vi.fn() } }));

const LISTADO = "l1";
const TOTAL = 1_000;
const POR_PAGINA = 2;
const clave = ["registros", LISTADO, {}];
const nombres = ["ana", "beto", "carla", "dora"];

let pagado: Record<string, number>;
let cache: QueryClient;
let cerrar: () => void;
let lista: InfiniteQueryObserver<Pagina<FilaRegistro>, Error, PaginasRegistros>;
let lecturasDeLista: number;
let demoraDeLista: number;

const espera = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const tardar = <T>(ms: number, dato: T) =>
  new Promise<T>((resolver) => setTimeout(() => resolver(dato), ms));

const fila = (registroId: string) =>
  ({
    registroId,
    listadoId: LISTADO,
    cliente: registroId,
    total: TOTAL,
    pagado: pagado[registroId],
    debe: TOTAL - pagado[registroId]!,
  }) as FilaRegistro;

const enPantalla = (registroId: string) =>
  lista
    .getCurrentResult()
    .data?.pages.flatMap(({ filas }) => filas)
    .find((una) => una.registroId === registroId)?.pagado;

/** La próxima relectura de una sola persona tarda esto. */
const demorarFila = (ms: number) =>
  vi
    .mocked(api.listarRegistros)
    .mockImplementationOnce((_, filtro) =>
      tardar(ms, { filas: [fila(filtro!.registroId!)], total: 1, pagina: 1, porPagina: 1 }),
    );

/** El servidor ya guardó el abono: la pantalla empieza a ponerse al día. */
function abonar(registroId: string, monto: number, demora: number) {
  pagado[registroId]! += monto;
  demorarFila(demora);
  return refrescar(cache, "pago", { listadoId: LISTADO, registroId });
}

/** Cada vez que se abre una pantalla se crea un observador nuevo, como hace React. */
function abrirPantalla() {
  lista = new InfiniteQueryObserver<Pagina<FilaRegistro>, Error, PaginasRegistros>(cache, {
    queryKey: clave,
    queryFn: ({ pageParam }) => {
      lecturasDeLista += 1;
      const pagina = pageParam as number;
      const elegidas = nombres.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
      return tardar(demoraDeLista, {
        filas: elegidas.map(fila),
        total: nombres.length,
        pagina,
        porPagina: POR_PAGINA,
      });
    },
    initialPageParam: 1,
    getNextPageParam: paginaSiguiente,
  });
  cerrar = lista.subscribe(() => undefined);
}

beforeEach(async () => {
  vi.useFakeTimers();
  vi.mocked(api.listarRegistros).mockReset();
  pagado = Object.fromEntries(nombres.map((nombre) => [nombre, 0]));
  lecturasDeLista = 0;
  demoraDeLista = 10;
  cache = crearCache(() => undefined);
  abrirPantalla();
  await espera(20);
  lecturasDeLista = 0;
});

afterEach(() => {
  cerrar();
  cache.clear();
  vi.useRealTimers();
});

describe("abonos seguidos a la misma persona", () => {
  it("la relectura del primero, que llega de última, no pisa el saldo nuevo", async () => {
    void abonar("ana", 100, 80);
    void abonar("ana", 100, 10);
    await espera(100);
    expect(enPantalla("ana")).toBe(200);
    expect(lecturasDeLista).toBe(0);
  });

  it.each([
    [10, 40, 80],
    [10, 80, 40],
    [40, 10, 80],
    [40, 80, 10],
    [80, 10, 40],
    [80, 40, 10],
  ])("tres abonos cuyas relecturas tardan %i, %i y %i ms", async (...demoras) => {
    for (const demora of demoras) void abonar("ana", 100, demora);
    await espera(100);
    expect(enPantalla("ana")).toBe(300);
  });

  it("si falla la última relectura, se lee la lista entera y no queda la anterior", async () => {
    void abonar("ana", 100, 80);
    pagado.ana! += 100;
    vi.mocked(api.listarRegistros).mockRejectedValueOnce(new Error("sin red"));
    void refrescar(cache, "pago", { listadoId: LISTADO, registroId: "ana" });
    await espera(100);
    expect(enPantalla("ana")).toBe(200);
  });

  it("no se da por terminado hasta mostrar el saldo nuevo", async () => {
    let listo = false;
    void abonar("ana", 100, 50).then(() => (listo = true));
    await espera(40);
    expect(listo).toBe(false);
    await espera(20);
    expect(listo).toBe(true);
    expect(enPantalla("ana")).toBe(100);
  });
});

describe("abonos mientras se lee otra cosa", () => {
  it("a dos personas a la vez: cada una conserva lo suyo, sin releer la lista", async () => {
    void abonar("ana", 100, 60);
    void abonar("beto", 300, 20);
    await espera(100);
    expect([enPantalla("ana"), enPantalla("beto")]).toEqual([100, 300]);
    expect(lecturasDeLista).toBe(0);
  });

  it("una lectura de la lista empezada antes del abono no devuelve el saldo viejo", async () => {
    demoraDeLista = 60;
    void lista.refetch();
    await espera(5);
    void abonar("ana", 100, 10);
    await espera(200);
    expect(enPantalla("ana")).toBe(100);
  });

  it("cargar más personas durante la relectura no devuelve el saldo viejo", async () => {
    void abonar("ana", 100, 20);
    demoraDeLista = 60;
    void lista.fetchNextPage();
    await espera(300);
    expect(enPantalla("ana")).toBe(100);
    // La lista vuelve a pedir la página al quedar libre: ver `ListaProgresiva`.
    void lista.fetchNextPage(SIN_CANCELAR);
    await espera(100);
    expect(enPantalla("ana")).toBe(100);
    expect(lista.getCurrentResult().data?.pages).toHaveLength(2);
  });

  it("pedir más personas no cancela una lectura en curso, que trae el saldo nuevo", async () => {
    pagado.ana! += 100;
    demoraDeLista = 60;
    void refrescar(cache, "entrega");
    await espera(5);
    void lista.fetchNextPage(SIN_CANCELAR);
    await espera(300);
    expect(enPantalla("ana")).toBe(100);
  });

  it("una relectura lenta no pisa una lista leída después de otro cambio", async () => {
    void abonar("ana", 100, 80);
    await espera(5);
    pagado.ana! += 400;
    void refrescar(cache, "entrega");
    await espera(200);
    expect(enPantalla("ana")).toBe(500);
  });

  it("un filtro recién elegido, aún sin datos, no trae el saldo de antes", async () => {
    cerrar();
    cache.clear();
    demoraDeLista = 60;
    abrirPantalla();
    await espera(5);
    void abonar("ana", 100, 10);
    await espera(200);
    expect(enPantalla("ana")).toBe(100);
  });

  it("una pantalla cerrada a mitad de lectura no reaparece con datos de antes", async () => {
    demoraDeLista = 60;
    void lista.refetch();
    await espera(5);
    cerrar();
    pagado.ana! += 100;
    void refrescar(cache, "pago");
    await espera(100);
    abrirPantalla();
    await espera(100);
    expect(enPantalla("ana")).toBe(100);
  });
});
