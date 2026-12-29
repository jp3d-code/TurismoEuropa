import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function capture(p: Page, name: string) {
  await p.evaluate(() => document.fonts.ready.then(() => true));
  expect(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await p.screenshot({
    path:
      "tmp/review/" +
      (process.env.QA_BROWSER === "webkit" ? "wk-" : "") +
      name +
      ".png",
    animations: "disabled",
    style: ".toast{display:none!important}",
  });
}
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
  await page.goto("./");
  await button(page, "Ver 3 rutas").click();
  await expect(page.getByRole("dialog").getByRole("article")).toHaveCount(3);
});

test("Tres rutas completas y dos informes PDF con importes reproducibles", async ({
  page,
}) => {
  await expect(page.getByRole("dialog")).toContainText(
    "Madrid → Valencia → Barcelona",
  );
  await capture(page, "rutas");
  await button(page, "Elegir ruta 2").click();
  await expect(page.locator(".day")).toHaveCount(7);
  await expect(page.locator(".day").first()).toContainText("París");
  await capture(page, "itinerario");
  for (const report of ["cronograma", "presupuesto"]) {
    const download = page.waitForEvent("download");
    await button(page, "Descargar " + report + " PDF").click();
    const file = await download;
    expect(file.suggestedFilename()).toContain(
      report === "cronograma" ? "itinerario" : "presupuesto",
    );
    expect(
      readFileSync(await file.path())
        .subarray(0, 4)
        .toString(),
    ).toBe("%PDF");
  }
  await button(page, "Ver Diagrama de Gantt").click();
  await expect(
    page.getByRole("heading", { name: "Diagrama de Gantt" }),
  ).toBeVisible();
  const chart = page.getByRole("region", { name: "Cronograma de alto nivel" });
  const city = chart.getByRole("button", { name: /^París/ });
  await expect(city).toHaveAttribute("aria-expanded", "false");
  await city.press("Enter");
  await expect(city).toHaveAttribute("aria-expanded", "true");
  await expect(
    chart.getByRole("group", { name: "Actividades en París" }),
  ).toContainText("Torre Eiffel");
  await capture(page, "gantt");
  await button(page, "Desplegar todo").click();
  await expect(
    chart.getByRole("group", { name: "Actividades en Bruselas" }),
  ).toContainText("París → Bruselas");
  await button(page, "Contraer todo").click();
  await expect(city).toHaveAttribute("aria-expanded", "false");
  await button(page, "Por horas").click();
  await button(page, "Día siguiente").click();
  await expect(page.getByLabel("Día del cronograma")).toHaveValue("2");
  await button(page, "Ver Curva S").click();
  await expect(
    page.getByRole("heading", { name: "Curva S de gastos" }),
  ).toBeVisible();
  await expect(page.locator(".recharts-line-curve").first()).toBeVisible();
  await capture(page, "curva");
  await button(page, "Ver 3 rutas").click();
  await expect(page.getByRole("dialog")).toContainText(
    "Roma → Florencia → Venecia",
  );
  await button(page, "Elegir ruta 3").click();
  await expect(page.locator(".day").first()).toContainText("Roma");
  await button(page, "Ver 3 rutas").click();
  await button(page, "Elegir ruta 1").click();
  await expect(page.locator(".day").first()).toContainText("Madrid");
});

test("Los sitios imprescindibles y los intereses se mantienen al elegir otra ruta", async ({
  page,
}) => {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Historia", exact: true }).click();
  await dialog.getByRole("button", { name: "Arte", exact: true }).click();
  const must = dialog.getByLabel("Añadir lugar imprescindible");
  await must.selectOption("prado");
  await must.selectOption("eiffel");
  const routes = dialog.getByRole("article");
  await expect(routes).toHaveCount(3);
  for (const card of await routes.all()) {
    await expect(card).toContainText("Museo del Prado");
    await expect(card).toContainText("Torre Eiffel");
    await expect(card).toContainText("2 de 2 intereses");
  }
  await expect(routes.first()).toContainText("Recomendada");
  await capture(page, "intereses");
  const route = await routes.nth(1).getByRole("heading").innerText();
  await button(page, "Elegir ruta 2").click();
  await expect(
    page.locator(".day").filter({ hasText: "Museo del Prado" }),
  ).toHaveCount(1);
  await expect(
    page.locator(".day").filter({ hasText: "Torre Eiffel" }),
  ).toHaveCount(1);
  await button(page, "Ver Diagrama de Gantt").click();
  await expect(page.getByText(route, { exact: true })).toBeVisible();
  await button(page, "Ver Curva S").click();
  await expect(page.getByText(route, { exact: true })).toBeVisible();
  await button(page, "Ver 3 rutas").click();
  await expect(
    dialog.getByRole("button", { name: "Arte", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(routes.nth(1).getByRole("heading")).toHaveText(route);
  await button(page, "Quitar Torre Eiffel").click();
  await expect(button(page, "Quitar Torre Eiffel")).toHaveCount(0);
});

test("Después de recargar se pueden comparar otros destinos sin cambiar el plan al cerrar", async ({
  page,
}) => {
  await button(page, "Elegir ruta 1").click();
  await expect(page.locator(".day").first()).toContainText("Madrid");
  await page.reload();
  await button(page, "Ver 3 rutas").click();
  await button(page, "Explorar otros destinos").click();
  await expect(page.getByRole("dialog")).toContainText(
    "Roma → Florencia → Venecia",
  );
  await button(page, "Cerrar").click();
  await expect(page.locator(".day").first()).toContainText("Madrid");
  await button(page, "Ver 3 rutas").click();
  await button(page, "Explorar otros destinos").click();
  await button(page, "Elegir ruta 3").click();
  await expect(page.locator(".day").first()).toContainText("Roma");
});

test("En móvil, Gantt y curva S permiten comparar, corregir y borrar un gasto local", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await capture(page, "rutas-movil");
  await button(page, "Elegir ruta 1").click();
  await capture(page, "itinerario-movil");
  await button(page, "Ver Diagrama de Gantt").click();
  await button(page, "Por horas").click();
  await capture(page, "gantt-movil");
  await button(page, "Ver Curva S").click();
  await button(page, "Registrar gasto").click();
  await page.getByLabel("Concepto").fill("Almuerzo de prueba");
  await page.getByLabel("Importe (EUR)").fill("12,75");
  await page.getByLabel("Día del gasto").selectOption("2");
  await page.getByLabel("Hora del gasto").fill("12:15");
  await button(page, "Guardar gasto").click();
  const totals = page
    .locator('[aria-live="polite"]')
    .filter({ hasText: "Previsto" })
    .first();
  await expect(totals).toContainText("12,75");
  await page.getByLabel("Día de comparación").selectOption("1");
  await expect(totals).not.toContainText("12,75");
  await page.getByLabel("Día de comparación").selectOption("4");
  await capture(page, "curva-movil");
  await page.reload();
  await expect(button(page, "Editar gasto Almuerzo de prueba")).toBeVisible();
  await button(page, "Editar gasto Almuerzo de prueba").click();
  await page.getByLabel("Importe (EUR)").fill("14,25");
  await button(page, "Guardar cambios").click();
  await expect(totals).toContainText("14,25");
  await button(page, "Eliminar gasto Almuerzo de prueba").click();
  await button(page, "Confirmar eliminación").click();
  await expect(page.getByText("Gastos registrados · 0")).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Diagrama de Gantt" }),
  ).toBeVisible();
});
