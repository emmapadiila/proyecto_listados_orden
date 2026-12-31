import { expect, test, type Page } from "@playwright/test";
import { abrirListado, boton, fila, POLLOS, usarPerfil, ventana } from "./ayudas";

const entregas = (page: Page) => page.getByRole("link", { name: /Entregas de dinero/ }).click();

test("un cobrador entrega el dinero y el administrador lo confirma", async ({ page }) => {
  await usarPerfil(page, "Andrés Rojas");
  await entregas(page);
  await boton(page, "Entregar el dinero de Andrés Rojas").click();
  // Quien entrega no puede confirmar que se recibió.
  await expect(boton(page, "Confirmar recepción")).toHaveCount(0);
  await boton(page, "Registrar entrega").click();
  await expect(ventana(page)).toBeHidden();
  await expect(page.getByText("Por confirmar $247.500").first()).toBeVisible();

  await usarPerfil(page, "Laura Gómez");
  await entregas(page);
  await boton(page, "Gestionar el dinero de Andrés Rojas").click();
  await boton(page, "Confirmar recepción").last().click();
  await expect(page.getByText("Recepción confirmada.").first()).toBeVisible();
  await expect(boton(page, /Gestionar el dinero de Andrés/)).toHaveCount(0);
});

test("confirmar una parte no permite más de lo disponible", async ({ page }) => {
  await abrirListado(page, POLLOS);
  await page.getByRole("button", { name: "Sin entregar", exact: true }).click();
  await expect(page.getByText("3 de 8")).toBeVisible();
  await page.getByRole("button", { name: "Seleccionar", exact: true }).click();
  await boton(page, "Seleccionar visibles").click();
  await boton(page, "Gestionar recepción").click();
  await page.getByLabel("Monto parcial").fill("200000");
  await boton(page, "Confirmar recepción").last().click();
  await expect(ventana(page)).toContainText("supera lo disponible");
  await page.getByLabel("Monto parcial").fill("100.000");
  await boton(page, "Confirmar recepción").last().click();
  await expect(page.getByText("Recepción confirmada.").first()).toBeVisible();
});

test("corregir un pago confirmado y anular uno sin confirmar", async ({ page }) => {
  await abrirListado(page, POLLOS);
  await fila(page, "Diana Marcela").getByRole("button").first().click();
  await boton(page, "Ver historial").click();
  await boton(page, "Corregir este pago").click();
  await expect(ventana(page)).toContainText("ya está confirmado");
  await page.getByLabel("Valor correcto").fill("45.000");
  await page.getByLabel("Motivo").fill("Error al escribir");
  await boton(page, "Guardar corrección").click();
  // El pago original se conserva y la corrección queda a la vista.
  await expect(ventana(page)).toContainText("Corrección de un pago: +$5.000");
  await page.keyboard.press("Escape");

  await fila(page, "Marta Lucía").getByRole("button").first().click();
  await boton(page, "Ver historial").click();
  await boton(page, "Corregir este pago").click();
  await page.getByLabel("Motivo").fill("Repetido");
  await page.getByRole("button", { name: "Anular", exact: true }).click();
  await expect(boton(page, "Volver a la persona")).toBeVisible();
  await expect(boton(page, "Corregir este pago")).toHaveCount(0);
});

test("registrar, ordenar y anular un gasto @escritorio", async ({ page }) => {
  await page.goto("/movimientos");
  await boton(page, "Registrar gasto").click();
  await page.getByLabel("Monto (COP)").fill("12,5");
  await page.getByLabel("Concepto").fill("Arriendo");
  await boton(page, "Guardar gasto").click();
  await expect(ventana(page)).toContainText("pesos enteros, sin decimales");
  await page.getByLabel("Monto (COP)").fill("900000");
  await boton(page, "Guardar gasto").click();
  await expect(ventana(page)).toBeHidden();
  await page.goto("/movimientos?tipo=gastos&orden=monto");
  const primero = page.getByRole("main").getByRole("listitem").first();
  await expect(primero).toContainText("Arriendo");
  await expect(primero).toContainText("$900.000");
  await primero.getByRole("button").click();
  await boton(page, "Anular movimiento").click();
  await page.getByLabel("Motivo").fill("Error");
  await page.getByRole("button", { name: "Anular", exact: true }).click();
  await expect(ventana(page)).toBeHidden();
  await expect(primero).not.toContainText("Arriendo");
});
