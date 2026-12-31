import { expect, test, type Page } from "@playwright/test";
import { abrirListado, boton, fila, POLLOS, ventana } from "./ayudas";

const buscador = (page: Page) => page.getByLabel("Buscar pagos por persona o listado");
const filas = (page: Page) => page.getByRole("main").getByRole("listitem");

test("un enlace con filtros abre la lista filtrada, y recargar la conserva", async ({ page }) => {
  await page.goto("/pagos?buscar=Kevin&tipo=abonos");
  for (const recargar of [false, true]) {
    if (recargar) await page.reload();
    await expect(buscador(page)).toHaveValue("Kevin");
    await expect(boton(page, "Abonos")).toHaveAttribute("aria-pressed", "true");
    await expect(filas(page).first()).toContainText("Kevin Salcedo");
    await expect(filas(page).filter({ hasNotText: "Kevin Salcedo" })).toHaveCount(0);
  }
});

test("«Atrás» y «Adelante» recorren los filtros, no cada letra", async ({ page }) => {
  await page.goto("/pagos");
  await boton(page, "Abonos").click();
  await expect(page).toHaveURL(/\?tipo=abonos$/);
  await buscador(page).pressSequentially("Kevi", { delay: 20 });
  await expect(page).toHaveURL(/buscar=Kevi$/);
  // Corregir la misma búsqueda no añade otro paso.
  await buscador(page).pressSequentially("n");
  await expect(page).toHaveURL(/buscar=Kevin$/);

  await page.goBack();
  await expect(page).toHaveURL(/\?tipo=abonos$/);
  await expect(buscador(page)).toHaveValue("");
  await page.goBack();
  await expect(page).toHaveURL(/\/pagos$/);
  await expect(boton(page, "Todos")).toHaveAttribute("aria-pressed", "true");
  await page.goForward();
  await page.goForward();
  await expect(buscador(page)).toHaveValue("Kevin");
  await expect(filas(page).first()).toContainText("Kevin Salcedo");
});

test("mientras se escribe no cambia la dirección en cada letra", async ({ page }) => {
  await page.goto("/pagos");
  await expect(filas(page).first()).toBeVisible();
  await page.evaluate(() => {
    document.body.dataset.vistas = "";
    for (const metodo of ["pushState", "replaceState"] as const) {
      const original = window.history[metodo].bind(window.history);
      window.history[metodo] = (datos, titulo, url) => {
        // Next.js repite la dirección que ya está al sincronizarse: esa no cuenta.
        const nueva = String(url) !== location.pathname + location.search;
        if (nueva) document.body.dataset.vistas += ` ${String(url)}`;
        original(datos, titulo, url);
      };
    }
  });
  await buscador(page).pressSequentially("Kevin", { delay: 50 });
  await expect(page).toHaveURL(/buscar=Kevin$/);
  await expect(page.locator("body")).toHaveAttribute("data-vistas", " /pagos?buscar=Kevin");
});

test("una dirección mal escrita no rompe la pantalla", async ({ page }) => {
  await page.goto("/pagos?tipo=inventado&metodo=no-existe&page=-3&otro=1");
  await expect(boton(page, "Todos")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Método de pago")).toHaveValue("");
  await expect(filas(page).first()).toBeVisible();
});

test("el detalle del listado recuerda sus filtros y se pueden quitar", async ({ page }) => {
  await abrirListado(page, POLLOS);
  await boton(page, "Pagados").click();
  await expect(page).toHaveURL(/estado=pagados$/);
  await page.getByLabel("Buscar en este listado").fill("nadie se llama así");
  await boton(page, "Quitar filtros").click();
  await expect(page).toHaveURL(/\/listados\/[^?]+$/);
  await expect(page.getByLabel("Buscar en este listado")).toHaveValue("");
  await expect(fila(page, "Yesid Castro")).toBeVisible();
});

test("las demás listas también guardan los suyos @escritorio", async ({ page }) => {
  for (const [ruta, pulsada] of [
    ["/clientes?saldo=al-dia", "Al día"],
    ["/listados?tipo=prestamos", "Préstamos"],
    ["/movimientos?tipo=gastos&orden=monto", "Gasto"],
  ] as const) {
    await page.goto(ruta);
    await expect(
      page.getByRole("main").getByRole("button", { name: pulsada, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(new RegExp(`${ruta.replace("?", "\\?")}$`));
  }
  await page.goto("/reportes?dias=30");
  await expect(page.getByLabel("Período del reporte")).toHaveValue("30");
});

test("la dirección recuerda hasta dónde se leyó una lista larga", async ({ page }) => {
  await abrirListado(page, POLLOS);
  await boton(page, "Más opciones del listado").click();
  await boton(page, /Importar WhatsApp/).click();
  const personas = Array.from(
    { length: 120 },
    (_, i) =>
      `Prueba ${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(65 + Math.floor(i / 26))} — $1.000`,
  );
  await page.getByLabel("Texto de WhatsApp").fill(personas.join("\n"));
  await boton(page, "Vista previa").click();
  await boton(page, "Guardar 120 registros").click();
  await expect(ventana(page)).toBeHidden();

  await page.getByLabel("Buscar en este listado").fill("Prueba");
  await expect(page).toHaveURL(/buscar=Prueba$/);
  await expect(filas(page)).toHaveCount(50);
  await filas(page).last().scrollIntoViewIfNeeded();
  await expect(page).toHaveURL(/page=2$/);

  await page.reload();
  await expect(filas(page)).toHaveCount(100);
  // Otro filtro empieza por el principio.
  await page.evaluate(() => window.scrollTo(0, 0));
  await boton(page, "Deben").click();
  await expect(page).toHaveURL(/buscar=Prueba&estado=deben$/);
});
