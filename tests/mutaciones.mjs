/**
 * Comprueba que las pruebas detectan vulnerabilidades: rompe una regla cada vez y espera fallos.
 * Cada caso corre en su propio PostgreSQL en memoria (PGlite). No toca el código ni otra base.
 *
 * Uso: npm run test:mutaciones
 */
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const INFORMES = mkdtempSync(join(tmpdir(), "cifra-mutaciones-"));

/** Cambia un fragmento de una función. Falla si el fragmento ya no existe. */
const cambiar = (funcion, antes, despues) => `
  do $m$ declare original text; begin
    select pg_get_functiondef(oid) into strict original from pg_proc
    where proname = '${funcion}'
      and pronamespace in ('public'::regnamespace, 'privado'::regnamespace);
    if position($a$${antes}$a$ in original) = 0 then
      raise exception 'La mutación de ${funcion} ya no aplica.';
    end if;
    execute replace(original, $a$${antes}$a$, $b$${despues}$b$);
  end $m$;`;
const abrir = (tabla, condicion = "true") =>
  `create policy mutada on public.${tabla} for select to authenticated using (${condicion});`;
const sinClaveUnica = (tabla) => `
  do $m$ declare c name; begin
    for c in select conname from pg_constraint where conrelid = 'public.${tabla}'::regclass
      and contype = 'u' and pg_get_constraintdef(oid) like '%clave_idempotencia%'
    loop execute format('alter table public.${tabla} drop constraint %I', c); end loop;
  end $m$;`;

const MUTACIONES = {
  // Aislamiento y permisos
  "RLS apagado en pagos": "alter table public.pagos disable row level security;",
  "clientes visibles para todos": abrir("clientes"),
  "métodos de pago visibles para todos": abrir("metodos_pago"),
  "auditoría visible para cobradores": abrir(
    "auditoria",
    "espacio_id in (select privado.mis_espacios())",
  ),
  "un cobrador edita roles": `create policy mutada on public.responsables for update
    to authenticated using (espacio_id in (select privado.mis_espacios())) with check (true);`,
  "una vista ignora RLS": "alter view public.historial_pagos set (security_invoker = false);",
  "lectura sin sesión": "grant select on public.listados to anon;",
  "función abierta sin sesión":
    "grant execute on function public.crear_espacio(text, text, uuid) to anon;",
  "escritura directa en pagos": `grant insert on public.pagos to authenticated;
    create policy mutada on public.pagos for insert to authenticated with check (true);`,
  "funciones sin comprobar el negocio": cambiar(
    "exigir_responsable",
    "where id = privado.mi_responsable(p_espacio_id)",
    "where espacio_id = p_espacio_id",
  ),
  "funciones sin comprobar que es administrador": cambiar(
    "exigir_admin",
    "v_responsable.rol <> 'Administrador'",
    "false",
  ),
  "un cobrador registra dinero de otro": cambiar(
    "registrar_pago",
    "v_actor.rol = 'Cobrador' and p_receptor_id is distinct from v_actor.id",
    "false",
  ),
  "un cobrador entrega dinero de otro": cambiar(
    "mover_dinero",
    "v_actor.rol = 'Administrador' or dp.receptor_id = v_actor.id",
    "true",
  ),
  "entra al negocio sin confirmar el correo": cambiar(
    "vincular_mi_cuenta",
    "and email_confirmed_at is not null",
    "",
  ),
  "un inactivo conserva el acceso":
    cambiar("mis_espacios", "and activo", "") + cambiar("mi_responsable", "and activo", ""),
  // Dinero
  "pagos duplicados":
    cambiar("registrar_pago", "and clave_idempotencia = p_clave", "and false") +
    sinClaveUnica("pagos"),
  "altas duplicadas": cambiar("reservar_operacion", "return v_previa.resultado", "return null"),
  "entregas duplicadas":
    cambiar("mover_dinero", "if found then", "if false then") +
    sinClaveUnica("entregas") +
    sinClaveUnica("confirmaciones"),
  "un abono supera la deuda":
    cambiar("registrar_pago", "or v_monto > v_debe", "") +
    "drop trigger revisar_pago on public.pagos;",
  "pagar todo cobra un saldo distinto del que se vio": cambiar(
    "registrar_pago",
    "p_monto is null and p_saldo <> v_debe",
    "false",
  ),
  "el saldo no se comprueba al escribir en la tabla": "drop trigger revisar_pago on public.pagos;",
  "una entrega supera el dinero disponible": cambiar("mover_dinero", "or v_restante > 0", ""),
  "lo disponible no se comprueba al escribir en la tabla": `
    drop trigger revisar_partida on public.entrega_partidas;
    drop trigger revisar_partida on public.confirmacion_partidas;`,
  "los préstamos cuentan como ingresos": cambiar("movimientos_netos", "and l.clase = 'venta'", ""),
  "un pago se puede editar": "drop trigger solo_anular on public.pagos;",
  "la auditoría se puede editar": "drop trigger impedir_cambios on public.auditoria;",
  "se anula dinero confirmado":
    cambiar("solo_anular", "where pago_id = old.id", "where false") +
    "drop trigger impedir_anular_confirmado on public.pagos;",
  "un listado archivado se puede cambiar": `
    drop trigger revisar_listado on public.pagos;
    drop trigger revisar_listado on public.registros;
    drop trigger revisar_listado on public.productos;`,
};

function probar(sql) {
  return new Promise((terminar) => {
    const informe = join(INFORMES, `${crypto.randomUUID()}.json`);
    const proceso = spawn(
      process.execPath,
      [
        "node_modules/vitest/vitest.mjs",
        "run",
        "tests/integration",
        "--reporter=json",
        `--outputFile=${informe}`,
      ],
      { stdio: "ignore", env: { ...process.env, PRUEBAS_DB_URL: "", PRUEBAS_MUTACION: sql } },
    );
    proceso.on("close", () => {
      const { testResults } = JSON.parse(readFileSync(informe, "utf8"));
      const pruebas = testResults.flatMap(({ assertionResults }) => assertionResults);
      const fallos = pruebas.filter(({ status }) => status === "failed");
      terminar({
        // Si la base no cargó, las pruebas no fallan: se saltan. Eso no cuenta como detección.
        valida: pruebas.some(({ status }) => status === "passed"),
        fallos: fallos.map(({ title }) => title),
        mensaje: testResults.find(({ message }) => message)?.message,
      });
    });
  });
}

const control = await probar("select 1;");
if (!control.valida || control.fallos.length) {
  console.error("Las pruebas ya fallan sin mutaciones:", control.fallos, control.mensaje);
  process.exit(1);
}
const cola = Object.entries(MUTACIONES);
let problemas = 0;
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let caso = cola.shift(); caso; caso = cola.shift()) {
      const [nombre, sql] = caso;
      const { valida, fallos, mensaje } = await probar(sql);
      if (valida && fallos.length) console.log(`✓ ${nombre} → ${fallos.length}: ${fallos[0]}`);
      else {
        problemas++;
        console.log(`✗ ${nombre} → ${valida ? "NO DETECTADA" : `no se pudo probar: ${mensaje}`}`);
      }
    }
  }),
);
console.log(
  `${Object.keys(MUTACIONES).length - problemas} detectadas, ${problemas} con problemas.`,
);
process.exitCode = problemas ? 1 : 0;
