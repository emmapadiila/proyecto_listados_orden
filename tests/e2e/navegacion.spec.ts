import { expect, test } from "@playwright/test";
import { boton, ventana } from "./ayudas";

const RUTAS = [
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
];

test("el buscador general lleva hasta la persona y su listado @escritorio", async ({ page }) => {
  await page.goto("/panel");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.keyboard.press("Control+k");
  await page.getByLabel(/Buscar persona, concepto/).fill("perez");
  await ventana(page)
    .getByRole("button", { name: /Carlos Pérez.*listados/ })
    .click();
  await expect(ventana(page)).toContainText("Pendiente en 3 listados:");
  await boton(page, "Abrir listado").first().click();
  await expect(page).toHaveURL(/\/listados\/.+/);
  await expect(boton(page, "Ver historial")).toBeVisible();
});

test("todas las pantallas abren sin errores ni desbordarse @escritorio", async ({ page }) => {
  test.slow();
  const errores: string[] = [];
  page.on("pageerror", (error) => errores.push(error.message));
  page.on("console", (mensaje) => {
    if (mensaje.type() === "error") errores.push(mensaje.text());
  });
  const ancho = page.viewportSize()!.width;
  for (const vista of ancho < 800 ? [320, ancho] : [ancho]) {
    await page.setViewportSize({ width: vista, height: 700 });
    for (const ruta of RUTAS) {
      await page.goto(`/${ruta}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const sobra = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(sobra, `${ruta} a ${vista} px`).toBeLessThanOrEqual(0);
    }
  }
  expect(errores).toEqual([]);
});

test("un listado que no existe y unos datos dañados no rompen la aplicación", async ({ page }) => {
  await page.goto("/listados/no-existe");
  await expect(page.getByRole("heading", { name: "Listado no encontrado" })).toBeVisible();
  await page.evaluate(() => localStorage.setItem("cifra-demo-v1", "{roto"));
  await page.goto("/listados");
  await expect(page.getByText("7 listados")).toBeVisible();
});

test("«Atrás» cierra la ventana abierta", async ({ page }) => {
  await page.goto("/listados");
  await page.getByRole("link", { name: "Panel", exact: true }).click();
  await expect(page).toHaveURL(/\/panel$/);
  await boton(page, /Buscar personas/).click();
  await expect(ventana(page)).toBeVisible();
  await page.goBack();
  await expect(ventana(page)).toBeHidden();
});
