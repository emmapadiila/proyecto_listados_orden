/**
 * Sesiones de base de datos para las pruebas. Por defecto usa PGlite, sin Docker ni red.
 * Con PRUEBAS_DB_URL usa esa base, que debe ser un Supabase local con los datos de ejemplo.
 */
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";

export type Fila = Record<string, unknown>;

export const ESPACIO = "e0000000-0000-4000-8000-000000000001";
export const LAURA = "b0000000-0000-4000-8000-000000000001";
export const ANDRES = "b0000000-0000-4000-8000-000000000002";
export const PAOLA = "b0000000-0000-4000-8000-000000000003";
export const cuenta = (n: number) => `c0000000-0000-4000-8000-00000000000${n}`;
export const clave = () => crypto.randomUUID();

export const PAGAR = "select registrar_pago($1, $2, $3, $4, $5) as id";
export const ENTREGAR = "select registrar_entrega($1, $2, $3) as id";
export const CONFIRMAR = "select confirmar_recepcion($1, $2, $3) as id";
export const AJUSTAR = "select registrar_ajuste($1, $2, $3, $4, $5) as id";
export const GUARDAR = "select guardar_persona($1, $2, $3, $4, $5) as id";

interface Base {
  sql(texto: string, valores?: unknown[]): Promise<Fila[]>;
  exec(texto: string): Promise<unknown>;
  close(): Promise<void>;
}

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

async function abrirPglite(): Promise<Base> {
  const db = new PGlite();
  await db.exec(leer("supabase-simulado.sql"));
  for (const carpeta of ["../../supabase/migrations/", "../../supabase/seeds/"]) {
    for (const archivo of readdirSync(new URL(carpeta, import.meta.url)).sort()) {
      if (archivo.endsWith(".sql")) await db.exec(leer(carpeta + archivo));
    }
  }
  // Una regla rota a propósito: ver tests/mutaciones.mjs.
  if (process.env.PRUEBAS_MUTACION) await db.exec(process.env.PRUEBAS_MUTACION);
  return {
    sql: async (texto, valores) => (await db.query<Fila>(texto, valores)).rows,
    exec: (texto) => db.exec(texto),
    close: () => db.close(),
  };
}

async function abrirPostgres(url: string): Promise<Base> {
  if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
    throw new Error("Las pruebas solo se ejecutan en una base local.");
  }
  // Los importes caben de sobra en un número de JavaScript.
  pg.types.setTypeParser(20, Number);
  const cliente = new pg.Client(url);
  await cliente.connect();
  return {
    sql: async (texto, valores) => (await cliente.query(texto, valores)).rows,
    exec: (texto) => cliente.query(texto),
    close: () => cliente.end(),
  };
}

let db: Base;

export class Sesion {
  /** Actúa como lo haría la API de Supabase con el token de esa cuenta. */
  async como(usuario: string | null) {
    await db.exec("reset role");
    await db.sql("select set_config('request.jwt.claims', $1, true)", [
      usuario ? JSON.stringify({ sub: usuario, role: "authenticated" }) : "",
    ]);
    await db.exec(`set local role ${usuario ? "authenticated" : "anon"}`);
  }

  comoDueno = () => db.exec("reset role; select set_config('request.jwt.claims', '', true)");

  sql = <T = Fila>(texto: string, valores: unknown[] = []) =>
    db.sql(texto, valores) as Promise<T[]>;

  async uno<T = Fila>(texto: string, valores: unknown[] = []): Promise<T> {
    const [fila] = await this.sql<T>(texto, valores);
    if (!fila) throw new Error(`Sin filas: ${texto}`);
    return fila;
  }

  async rechaza(mensaje: RegExp, texto: string, valores: unknown[] = []) {
    await db.exec("savepoint intento");
    await expect(db.sql(texto, valores)).rejects.toThrow(mensaje);
    await db.exec("rollback to savepoint intento");
  }

  async listado(clase = "venta", precio: number | null = null, unidad = "libra") {
    const { id } = await this.uno<{ id: string }>(
      "select crear_listado($1, 'Prueba', $2, $3, $4, $5) as id",
      [ESPACIO, clase, clave(), precio, unidad],
    );
    return id;
  }

  async persona(total = 100_000, nombre = "Persona de prueba", clase = "venta") {
    const listado = await this.listado(clase);
    const registro = await this.guardar(listado, nombre, [{ concepto: "Pollo", monto: total }]);
    return { listado, registro };
  }

  async guardar(listado: string, nombre: string, productos: Fila[], registro?: string) {
    const { id } = await this.uno<{ id: string }>(GUARDAR, [
      listado,
      nombre,
      JSON.stringify(productos),
      clave(),
      registro ?? null,
    ]);
    return id;
  }

  async pagar(registro: string, monto: number | null, receptor: string, unaClave = clave()) {
    const { id } = await this.uno<{ id: string }>(PAGAR, [
      registro,
      monto,
      "Efectivo",
      receptor,
      unaClave,
    ]);
    return id;
  }

  saldo = (registro: string) =>
    this.uno(
      `select clase, total, pagado, debe, estado_pago, vencido from saldos_registros
       where registro_id = $1`,
      [registro],
    );

  dinero = (pago: string) =>
    this.uno(
      `select monto, confirmado, por_confirmar, sin_entregar, estado_entrega
       from dinero_pagos where pago_id = $1`,
      [pago],
    );
}

export function prepararBase() {
  const url = process.env.PRUEBAS_DB_URL;
  beforeAll(async () => {
    db = await (url ? abrirPostgres(url) : abrirPglite());
  }, 60_000);
  afterAll(() => db.close());
}

/** Cada prueba se deshace al terminar, así que no dependen unas de otras ni dejan rastro. */
export const prueba = (nombre: string, cuerpo: (s: Sesion) => Promise<void>) =>
  it(nombre, async () => {
    await db.exec("begin");
    try {
      await db.exec(`
        insert into auth.users (id, email, email_confirmed_at) values
          ('${cuenta(1)}', 'laura@example.com', now()),
          ('${cuenta(2)}', 'andres@example.com', now()),
          ('${cuenta(3)}', 'paola@example.com', null),
          ('${cuenta(4)}', 'ajena@example.com', now());
        update public.responsables set usuario_id = '${cuenta(1)}' where id = '${LAURA}';
        update public.responsables set usuario_id = '${cuenta(2)}' where id = '${ANDRES}';
      `);
      await cuerpo(new Sesion());
    } finally {
      await db.exec("rollback");
    }
  });
