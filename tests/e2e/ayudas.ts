import { expect, type Page } from "@playwright/test";

/** Abre un listado desde la pantalla de inicio, como lo haría una persona. */
export async function abrirListado(page: Page, nombre: RegExp) {
  await page.goto("/listados");
  await page.getByRole("main").getByRole("link", { name: nombre }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: nombre })).toBeVisible();
}

export const POLLOS = /Pollos — Lista 2/;
export const ventana = (page: Page) => page.getByRole("dialog");
export const boton = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
export const fila = (page: Page, persona: string) =>
  page.getByRole("main").getByRole("listitem").filter({ hasText: persona });

/** Cobro rápido desde la lista. Espera a que la ventana se cierre, no a que se guarde. */
export async function cobrar(page: Page, persona: string, monto: string) {
  await boton(page, `Cobrar a ${persona}`).click();
  await page.getByLabel("Cuánto pagó").fill(monto);
  await ventana(page).getByRole("button", { name: "Efectivo" }).click();
  await ventana(page).locator("button[type=submit]").click();
  await expect(ventana(page)).toBeHidden();
}

/** Lo que harán los próximos cobros. Ver `src/mocks/fallos-demo.ts`. */
export const simular = (page: Page, ...planes: ("rechazo" | "corte" | "lento" | "ok")[]) =>
  page.evaluate((plan) => sessionStorage.setItem("cifra-fallos", plan), planes.join(","));

/** Cambia de persona en la demostración, para probar permisos distintos. */
export async function usarPerfil(page: Page, nombre: string) {
  await page.goto("/perfil");
  await boton(page, `Activar a ${nombre}`).click();
  await expect(
    page.getByText(new RegExp(`Ahora usas el perfil de ${nombre}`)).first(),
  ).toBeVisible();
}
