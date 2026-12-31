import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Las páginas y los endpoints pasan por los servicios, nunca directo a los datos.
    files: ["src/app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/modules/*/repositories/**", "@/server/db/**", "@/mocks/**"],
              message: "Accede a los datos a través de los servicios del módulo.",
            },
          ],
        },
      ],
    },
  },
  {
    // La interfaz no depende del código de servidor.
    files: [
      "src/components/**/*.{ts,tsx}",
      "src/hooks/**/*.{ts,tsx}",
      "src/modules/*/components/**/*.{ts,tsx}",
      "src/modules/*/hooks/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/server/**",
                "@/mocks/**",
                "@/modules/*/services/**",
                "@/modules/*/repositories/**",
                "../**/services/**",
                "../**/repositories/**",
              ],
              message:
                "La interfaz no puede importar código de servidor ni datos simulados. Usa @/config/api.",
            },
          ],
        },
      ],
    },
  },
  {
    // Los esquemas valen igual en el navegador y en el servidor: no dependen de ninguno.
    files: ["src/validations/**/*.ts", "src/modules/*/validations/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [{ name: "server-only", message: "Los formularios también usan los esquemas." }],
          patterns: [
            {
              group: [
                "@/server/**",
                "@/cliente/**",
                "@/mocks/**",
                "@/config/**",
                "@/components/**",
                "@/hooks/**",
                "@/modules/*/services/**",
                "@/modules/*/repositories/**",
                "../services/**",
                "../repositories/**",
              ],
              message: "Los esquemas los comparten el navegador y el servidor.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    "playwright-report/**",
    "test-results/**",
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "next-env.d.ts",
  ]),
]);
