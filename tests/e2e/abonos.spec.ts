import { expect, test } from "@playwright/test";
import { abrirListado, boton, cobrar, fila, POLLOS, simular, ventana } from "./ayudas";

const PERSONA = "Yesid Castro"; // Debe $38.000

test.beforeEach(({ page }) => abrirListado(page, POLLOS));

test("un abono se ve al instante y luego se confirma", async ({ page }) => {
  await simular(page, "lento");
  await cobrar(page, PERSONA, "10.000");
  // La respuesta tarda 2 segundos: esto se ve antes de que llegue.
  await expect(fila(page, PERSONA)).toContainText("Debe $28.000", { timeout: 1_000 });
  await expect(fila(page, PERSONA)).toContainText("Guardando…");
  await expect(page.getByText("Abono de $10.000 registrado.").first()).toBeVisible();
  await expect(fila(page, PERSONA)).not.toContainText("Guardando…");
  await expect(fila(page, PERSONA)).toContainText("Debe $28.000");
  await page.reload();
  await expect(fila(page, PERSONA)).toContainText("Debe $28.000");
});

test("si el servidor rechaza uno, se deshace ese y se conservan los demás", async ({ page }) => {
  await cobrar(page, PERSONA, "10.000");
  await expect(page.getByText("Abono de $10.000 registrado.").first()).toBeVisible();
  await simular(page, "rechazo");
  await cobrar(page, PERSONA, "5.000");
  const aviso = page.getByRole("main").getByRole("alert");
  await expect(aviso).toContainText(`No se guardó el pago de $5.000 de ${PERSONA}`);
  await expect(fila(page, PERSONA)).toContainText("Debe $28.000");
  await aviso.getByRole("button", { name: /Descartar/ }).click();
  await expect(aviso).toBeHidden();
  await page.reload();
  await expect(fila(page, PERSONA)).toContainText("Debe $28.000");
});

test("si se corta la red, reintentar guarda el pago una sola vez", async ({ page }) => {
  await simular(page, "corte");
  await cobrar(page, PERSONA, "10.000");
  await boton(page, "Reintentar").click();
  await expect(page.getByText("Abono de $10.000 registrado.").first()).toBeVisible();
  await expect(fila(page, PERSONA)).toContainText("Debe $28.000");
  await fila(page, PERSONA).getByRole("button").first().click();
  await boton(page, "Ver historial").click();
  await expect(ventana(page).getByText("Abono · Efectivo")).toHaveCount(1);
});

test("dos abonos seguidos a la misma persona se suman", async ({ page }) => {
  await simular(page, "lento", "ok");
  await cobrar(page, PERSONA, "10.000");
  await cobrar(page, PERSONA, "5.000");
  await expect(fila(page, PERSONA)).toContainText("Debe $23.000", { timeout: 1_000 });
  await expect(page.getByText("Abono de $5.000 registrado.").first()).toBeVisible();
  await page.reload();
  await expect(fila(page, PERSONA)).toContainText("Debe $23.000");
});

test("pagar todo no cobra otra cifra si el saldo cambió desde otra pestaña", async ({
  page,
  context,
}) => {
  await boton(page, `Cobrar a ${PERSONA}`).click();
  await expect(ventana(page).locator("button[type=submit]")).toHaveText("Cobrar $38.000");
  const otra = await context.newPage();
  await abrirListado(otra, POLLOS);
  await cobrar(otra, PERSONA, "8.000");
  await expect(otra.getByText("Abono de $8.000 registrado.").first()).toBeVisible();

  await ventana(page).getByRole("button", { name: "Efectivo" }).click();
  await ventana(page).locator("button[type=submit]").click();
  // O el formulario ya se enteró, o lo rechaza el servidor. Nunca se cobra sin confirmar.
  await expect(page.getByText(/ahora debe \$30\.000|supera el saldo/).first()).toBeVisible();
  await page.reload();
  await expect(fila(page, PERSONA)).toContainText("Debe $30.000");
});

test("la ficha de la persona también muestra el fallo", async ({ page }) => {
  await fila(page, PERSONA).getByRole("button").first().click();
  await boton(page, "Registrar abono").click();
  await simular(page, "rechazo");
  await page.getByLabel("Monto del abono").fill("1.000");
  await ventana(page).getByRole("button", { name: "Efectivo" }).click();
  await boton(page, "Guardar abono").click();
  await expect(ventana(page).getByRole("alert")).toContainText("No se guardó el pago de $1.000");
  await expect(ventana(page)).toContainText("Debe$38.000");
});

test.describe("montos que no se aceptan", () => {
  for (const [escrito, mensaje] of [
    ["-5000", "El monto debe ser mayor a cero."],
    ["0", "El monto debe ser mayor a cero."],
    ["1500,50", "Usa pesos enteros, sin decimales."],
    ["cinco mil", "Escribe un monto válido en pesos."],
    ["38.001", "El abono supera el saldo pendiente de $38.000."],
  ] as const) {
    test(`«${escrito}»`, async ({ page }) => {
      await boton(page, `Cobrar a ${PERSONA}`).click();
      await page.getByLabel("Cuánto pagó").fill(escrito);
      await ventana(page).locator("button[type=submit]").click();
      await expect(ventana(page).getByRole("alert")).toHaveText(mensaje);
      await page.keyboard.press("Escape");
      await expect(fila(page, PERSONA)).toContainText("Debe $38.000");
    });
  }
});
