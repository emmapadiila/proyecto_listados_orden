import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { abrirListado, boton, fila, POLLOS, ventana } from "./ayudas";

/** Reglas automáticas de WCAG 2.2, niveles A y AA. No sustituyen una revisión con lector de pantalla. */
async function sinFallos(page: Page, donde: string) {
  // A mitad de una transición los colores todavía no son los finales.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animacion) => animacion.finished.catch(() => null))),
  );
  const { violations } = await new AxeBuilder({ page })
    // Las iniciales del avatar son un adorno: el enlace se llama por lo que hace.
    .exclude('a[aria-label="Perfil y configuración"]')
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const fallos = violations.flatMap(({ id, nodes }) =>
    nodes.map(({ target, failureSummary }) => `${id}: ${target.join(" ")}\n${failureSummary}`),
  );
  expect.soft(fallos, donde).toEqual([]);
}

test("las pantallas cumplen las reglas automáticas @escritorio", async ({ page }) => {
  test.slow();
  // Con reducción de movimiento, la espera a las animaciones es inmediata.
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const ruta of [
    "listados",
    "prestamos",
    "panel",
    "movimientos",
    "reportes",
    "clientes",
    "pagos",
    "entregas",
    "configuracion",
    "auditoria",
    "perfil",
    "ingresar",
    "registro",
    "recuperar",
    "crear-negocio",
  ]) {
    await page.goto(`/${ruta}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByLabel("Cargando")).toHaveCount(0);
    await sinFallos(page, ruta);
  }
});

test("el detalle y sus ventanas cumplen las reglas automáticas", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await abrirListado(page, POLLOS);
  await expect(fila(page, "Yesid Castro")).toBeVisible();
  await sinFallos(page, "listado");
  await fila(page, "Yesid Castro").getByRole("button").first().click();
  await expect(boton(page, "Ver historial")).toBeVisible();
  await sinFallos(page, "ficha");
  await boton(page, "Registrar abono").click();
  await page.getByLabel("Monto del abono").fill("0");
  await boton(page, "Guardar abono").click();
  await expect(ventana(page).getByRole("alert")).toBeVisible();
  await sinFallos(page, "abono con error");
  await page.keyboard.press("Escape");
  await boton(page, "Agregar persona").first().click();
  await expect(page.getByLabel("Nombre de la persona")).toBeVisible();
  await sinFallos(page, "agregar persona");
});

test("un error marca su campo, lo describe y le lleva el foco", async ({ page }) => {
  await abrirListado(page, POLLOS);
  await fila(page, "Yesid Castro").getByRole("button").first().click();
  await boton(page, "Registrar abono").click();
  const monto = page.getByLabel("Monto del abono");
  await monto.fill("90.000");
  await expect(monto).not.toHaveAttribute("aria-invalid");
  await ventana(page).getByRole("button", { name: "Efectivo" }).click();
  await boton(page, "Guardar abono").click();
  await expect(monto).toBeFocused();
  await expect(monto).toHaveAttribute("aria-invalid", "true");
  await expect(monto).toHaveAccessibleDescription(/supera el saldo/);
  // Corregirlo quita la marca, y el foco pasa a lo siguiente que falta.
  await monto.fill("1.000");
  await expect(monto).not.toHaveAttribute("aria-invalid");
});

test("en un formulario con varias líneas, el foco va a la que falla", async ({ page }) => {
  await abrirListado(page, POLLOS);
  await boton(page, "Agregar persona").first().click();
  await page.getByLabel("Nombre de la persona").fill("Persona Prueba");
  await boton(page, "Agregar producto").click();
  const valores = page.getByLabel("Valor de la compra");
  await valores.nth(0).fill("10.000");
  await valores.nth(1).fill("12,5");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(valores.nth(1)).toBeFocused();
  await expect(valores.nth(1)).toHaveAccessibleDescription(/^Línea 2: /);
  await expect(valores.nth(0)).not.toHaveAttribute("aria-invalid");
});

test("con el teclado se salta al contenido y se sigue el cambio de pantalla @escritorio", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "Recorrido con teclado");
  await page.goto("/pagos?tipo=abonos");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.keyboard.press("Tab");
  const saltar = page.getByRole("link", { name: "Saltar al contenido" });
  await expect(saltar).toBeFocused();
  await expect(saltar).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await expect(page).toHaveURL(/\/pagos\?tipo=abonos$/);

  await page.getByRole("link", { name: "Panel", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/panel$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  // Una ventana devuelve el foco a quien la abrió.
  const nuevo = page.getByRole("button", { name: "Nuevo listado" });
  await nuevo.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Nombre")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(nuevo).toBeFocused();
});
