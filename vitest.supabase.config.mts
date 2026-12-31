/** Pruebas contra Supabase local y la aplicación compilada. Ver docs/api.md. */
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/{integration,api}/**/*.test.ts"],
    globalSetup: "tests/api/arranque.ts",
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
