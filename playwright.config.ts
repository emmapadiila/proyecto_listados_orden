import { defineConfig, devices } from "@playwright/test";

/**
 * Recorridos completos en el navegador, con los datos de la demostración: no hace falta Docker.
 * Cada prueba usa un navegador limpio, así que empieza siempre con los mismos datos ficticios.
 * Las pruebas contra Supabase real son otras: `npm run test:supabase`.
 */
const PUERTO = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  // Con más, el equipo se satura y aparecen fallos por tiempo que no son de la aplicación.
  workers: 3,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    locale: "es-CO",
    timezoneId: "America/Bogota",
    trace: "retain-on-failure",
    // El service worker guardaría archivos entre pasos y ocultaría peticiones.
    serviceWorkers: "block",
  },
  projects: [
    { name: "celular", use: { ...devices["Pixel 7"] } },
    {
      name: "escritorio",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
      grep: /@escritorio/,
    },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PUERTO}`,
    url: `http://localhost:${PUERTO}/ingresar`,
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
    env: { NEXT_PUBLIC_DATOS: "simulados", NEXT_PUBLIC_SIMULAR_FALLOS: "si" },
  },
});
