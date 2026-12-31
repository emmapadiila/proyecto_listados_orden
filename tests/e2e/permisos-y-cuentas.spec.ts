import { expect, test } from "@playwright/test";
import { abrirListado, boton, fila, POLLOS, usarPerfil, ventana } from "./ayudas";

test("un cobrador no ve lo que solo puede hacer un administrador", async ({ page }) => {
  await usarPerfil(page, "Andrés Rojas");
  await expect(boton(page, "Agregar responsable")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Auditoría/ })).toHaveCount(0);
  await page.goto("/auditoria");
  await expect(page.getByText(/Solo un administrador/)).toBeVisible();
  await page.goto("/configuracion");
  await expect(page.getByText(/la cambia un administrador/)).toBeVisible();
  await expect(page.getByLabel("Nombre del negocio")).toHaveCount(0);

  await abrirListado(page, POLLOS);
  await boton(page, "Más opciones del listado").click();
  await expect(boton(page, /Duplicar listado/)).toBeVisible();
  await expect(boton(page, /Archivar listado/)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await fila(page, "Yesid Castro").getByRole("button").first().click();
  await boton(page, "Registrar abono").click();
  // Solo puede registrar dinero que recibió él mismo.
  await expect(page.getByLabel("Quién recibió")).toHaveCount(0);
});

test("el negocio no se queda sin administrador", async ({ page }) => {
  await page.goto("/perfil");
  await boton(page, "Editar a Laura Gómez").click();
  await ventana(page).getByRole("combobox", { name: "Rol" }).selectOption("Cobrador");
  await boton(page, "Guardar responsable").click();
  await expect(ventana(page)).toContainText("al menos un administrador");
});

test("cada cambio queda en la auditoría", async ({ page }) => {
  await page.goto("/movimientos");
  await boton(page, "Registrar gasto").click();
  await page.getByLabel("Monto (COP)").fill("7000");
  await page.getByLabel("Concepto").fill("Hielo auditado");
  await boton(page, "Guardar gasto").click();
  await expect(ventana(page)).toBeHidden();
  await page.goto("/auditoria");
  await expect(page.getByText(/Hielo auditado/)).toBeVisible();
  await page.getByRole("button", { name: "Pagos", exact: true }).click();
  await expect(page.getByText(/No hay cambios/)).toBeVisible();
});

test("sin sesión se pide entrar, y después se vuelve al mismo enlace", async ({ page }) => {
  await page.goto("/perfil");
  await boton(page, "Cerrar sesión").click();
  await expect(page).toHaveURL(/\/ingresar$/);
  await page.goto("/pagos?buscar=Kevin");
  await expect(page).toHaveURL(/\/ingresar\?volver=/);
  await page.getByLabel("Correo").fill("a@ejemplo.co");
  await page.getByLabel("Contraseña").fill("inventada");
  await boton(page, "Entrar").click();
  await expect(page).toHaveURL(/\/pagos\?buscar=Kevin$/);
  await expect(page.getByLabel("Buscar pagos por persona o listado")).toHaveValue("Kevin");
  const guardado = await page.evaluate(() => JSON.stringify(localStorage));
  expect(guardado).not.toMatch(/inventada|a@ejemplo/);
});

test("configurar métodos de pago y categorías", async ({ page }) => {
  await page.goto("/configuracion");
  await boton(page, "Agregar método de pago").click();
  await page.getByLabel("Nombre", { exact: true }).fill("Bancolombia");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(ventana(page)).toBeHidden();
  for (const [nombre, aceptado] of [
    ["Rutas", true],
    ["rutas", false],
  ] as const) {
    await boton(page, "Agregar categoría").click();
    await page.getByLabel("Nombre", { exact: true }).fill(nombre);
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    if (aceptado) await expect(ventana(page)).toBeHidden();
    else await expect(ventana(page)).toContainText("Ya existe");
  }
  await abrirListado(page, POLLOS);
  await boton(page, "Cobrar a Yesid Castro").click();
  await expect(boton(page, "Bancolombia")).toBeVisible();
});
