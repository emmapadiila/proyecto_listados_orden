import { expect, test } from "@playwright/test";
import { abrirListado, boton, fila, POLLOS, ventana } from "./ayudas";

test("crear un listado, agregar una persona con dos productos y cobrarle", async ({ page }) => {
  await page.goto("/listados");
  await boton(page, "Nuevo listado").first().click();
  await page.getByLabel("Nombre").fill("Pollos — Lista 3");
  await page.getByLabel("Precio (opcional)").fill("10000");
  await boton(page, "Crear y abrir listado").click();
  await expect(page.getByRole("heading", { level: 1, name: "Pollos — Lista 3" })).toBeVisible();

  await boton(page, "Agregar persona").first().click();
  await page.getByLabel("Nombre de la persona").fill("Teresa Polo");
  await page.getByLabel("Libras (lb)").fill("5");
  await page.getByLabel("Onzas (oz)").fill("8");
  await expect(page.getByLabel("Valor de la compra")).toHaveValue("$55.000");
  await boton(page, "Agregar producto").click();
  await page.getByLabel("Concepto (opcional)").nth(1).fill("Chorizo");
  await page.getByLabel("Valor de la compra").nth(1).fill("15000");
  // Pulsar dos veces no guarda a la persona dos veces.
  await page.getByRole("button", { name: "Guardar", exact: true }).dblclick();
  await expect(ventana(page)).toBeHidden();
  await expect(fila(page, "Teresa Polo")).toHaveCount(1);
  await expect(fila(page, "Teresa Polo")).toContainText("Debe $70.000");

  await fila(page, "Teresa Polo").getByRole("button").first().click();
  await boton(page, "Registrar abono").click();
  await page.getByLabel("Monto del abono").fill("80.000");
  await ventana(page).getByRole("button", { name: "Nequi" }).click();
  await boton(page, "Guardar abono").click();
  await expect(ventana(page)).toContainText("supera el saldo");
  await page.getByLabel("Monto del abono").fill("20.000");
  await boton(page, "Guardar abono").click();
  await expect(boton(page, "Pagó completo")).toBeEnabled();
  await boton(page, "Pagó completo").click();
  await ventana(page).getByRole("button", { name: "Efectivo" }).click();
  await boton(page, "Confirmar pago completo").click();
  await expect(boton(page, "Pagó completo")).toBeDisabled();
  await boton(page, "Ver historial").click();
  await expect(ventana(page)).toContainText("Abono · Nequi");
  await expect(ventana(page)).toContainText("Pago · Efectivo");
  await page.reload();
  await expect(fila(page, "Teresa Polo")).toContainText("Pagado");
});

test("importar un listado de WhatsApp después de revisarlo", async ({ page }) => {
  await abrirListado(page, POLLOS);
  await boton(page, "Más opciones del listado").click();
  await boton(page, /Importar WhatsApp/).click();
  await page
    .getByLabel("Texto de WhatsApp")
    .fill(
      "Camila Ruiz — $50.000 ✅\nCristian — $41.500 — abonó $11.500 nequi\nDito — 2,5 lb\nNadie",
    );
  await boton(page, "Vista previa").click();
  await expect(ventana(page)).toContainText("4 líneas revisadas");
  await page.getByLabel("Importar Dito").uncheck();
  await boton(page, "Guardar 2 registros").click();
  await expect(ventana(page)).toBeHidden();
  await expect(fila(page, "Camila Ruiz")).toContainText("Pagado");
  await expect(fila(page, "Cristian")).toContainText("Debe $30.000");
  await expect(fila(page, "Dito")).toHaveCount(0);
});

test("los filtros por estado cuadran con el total", async ({ page }) => {
  await abrirListado(page, POLLOS);
  const contar = async (filtro: string) => {
    const opcion = page.getByRole("main").getByRole("button", { name: filtro, exact: true });
    await opcion.click();
    await expect(opcion).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
    return fila(page, "").count();
  };
  await expect(fila(page, "Yesid Castro")).toBeVisible();
  const total = await contar("Todos");
  const deben = await contar("Deben");
  expect(deben).toBeGreaterThan(0);
  expect((await contar("Pendientes")) + (await contar("Abonaron"))).toBe(deben);
  expect((await contar("Pagados")) + deben).toBe(total);
});

test("un listado archivado queda en solo lectura y se puede restaurar", async ({ page }) => {
  await abrirListado(page, POLLOS);
  await boton(page, "Más opciones del listado").click();
  await boton(page, /Archivar listado/).click();
  await page.getByRole("button", { name: "Archivar", exact: true }).click();
  await expect(page.getByText(/Archivado el/)).toBeVisible();
  await expect(boton(page, "Agregar persona")).toHaveCount(0);
  await fila(page, "Yesid Castro").getByRole("button").first().click();
  await expect(boton(page, "Registrar abono")).toBeDisabled();
  await page.keyboard.press("Escape");
  await boton(page, "Más opciones del listado").click();
  await boton(page, /Restaurar listado/).click();
  await page.getByRole("button", { name: "Restaurar", exact: true }).click();
  await expect(boton(page, "Agregar persona").first()).toBeVisible();
});

test("duplicar copia las personas, pero no sus compras ni sus pagos", async ({ page }) => {
  await abrirListado(page, POLLOS);
  await boton(page, "Más opciones del listado").click();
  await boton(page, /Duplicar listado/).click();
  await page.getByRole("button", { name: "Duplicar", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: /\(copia\)/ })).toBeVisible();
  await expect(page.getByText("8 de 8")).toBeVisible();
  await expect(fila(page, "Yesid Castro")).toContainText("Sin compras");
});

test("un préstamo vencido se marca, y quitar la fecha lo corrige", async ({ page }) => {
  await page.goto("/prestamos");
  await page.getByRole("main").getByRole("listitem").getByRole("link").first().click();
  await boton(page, "Agregar persona").first().click();
  await expect(page.getByLabel("Libras (lb)")).toHaveCount(0);
  await page.getByLabel("Nombre de la persona").fill("Zoila Prueba");
  await page.getByLabel("Valor prestado").fill("100000");
  await page.getByLabel(/Fecha de devolución/).fill("2025-01-31");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(fila(page, "Zoila Prueba")).toContainText("Vencido");
  await fila(page, "Zoila Prueba").getByRole("button").first().click();
  await boton(page, "Editar información").click();
  await page.getByLabel(/Fecha de devolución/).fill("");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(boton(page, "Ver historial")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(fila(page, "Zoila Prueba")).not.toContainText("Vencido");
});

test("compartir y exportar un listado", async ({ page }) => {
  await abrirListado(page, POLLOS);
  await page.getByRole("button", { name: "Compartir", exact: true }).click();
  const mensaje = ventana(page).locator("textarea");
  await expect(mensaje).toHaveValue(/^📋 \*Pollos/);
  await expect(page.getByRole("link", { name: "Abrir WhatsApp" })).toHaveAttribute(
    "href",
    /^https:\/\/wa\.me\/\?text=/,
  );
  await boton(page, "Solo quienes deben").click();
  await expect(mensaje).toHaveValue(/Pendientes de pago/);
  await expect(mensaje).not.toHaveValue(/✅/);
  await page.keyboard.press("Escape");
  await boton(page, "Más opciones del listado").click();
  await boton(page, /Exportar/).click();
  for (const [nombre, extension] of [
    [/^PDF/, /\.pdf$/],
    [/^Excel/, /\.xlsx$/],
  ] as const) {
    const descarga = page.waitForEvent("download");
    await expect(boton(page, nombre)).toBeEnabled();
    await boton(page, nombre).click();
    expect((await descarga).suggestedFilename()).toMatch(extension);
  }
});
