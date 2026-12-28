import { expect, test } from "@playwright/test";

test("Curva S desglosa cada día y limita los gastos a la hora elegida", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("./");
  await button("Ver 3 rutas").click();
  await button("Elegir ruta 1").click();
  await button("Ver Curva S").click();
  await button("Registrar gasto").click();
  await page.getByLabel("Concepto").fill("Almuerzo en la plaza");
  await page.getByLabel("Importe (EUR)").fill("18,75");
  await page.getByLabel("Día del gasto").selectOption("2");
  await page.getByLabel("Hora del gasto").fill("13:30");
  await button("Guardar gasto").click();
  const report = page.getByRole("region", {
    name: "Detalle de gastos por día",
  });
  const days = report.locator("details");
  await expect(days).toHaveCount(7);
  await expect(days.first().locator("summary")).toContainText("Madrid");
  const day = days.nth(1);
  await expect(day.locator("summary")).toContainText("18,75");
  await day.locator("summary").click();
  await expect(day.getByText("13:30 · Almuerzo en la plaza")).toBeVisible();
  await expect(day.getByText("Reserva y gastos sin horario")).toBeVisible();
  await page.getByLabel("Día de comparación").selectOption("2");
  await page.getByLabel("Hora de comparación").fill("13:29");
  await expect(day).not.toContainText("Almuerzo en la plaza");
  await expect(day.locator("summary")).not.toContainText("18,75");
  await page.getByLabel("Hora de comparación").fill("13:30");
  await expect(day.getByText("13:30 · Almuerzo en la plaza")).toBeVisible();
  await expect(report).toContainText("Hasta el día 2 · 13:30");
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await report.locator("h3").scrollIntoViewIfNeeded();
    await expect(report.locator("h3")).toBeInViewport();
    expect(
      await report.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBeTruthy();
    await report.screenshot({
      path:
        "tmp/review/" +
        (process.env.QA_BROWSER === "webkit" ? "wk-" : "") +
        "curva-dias-" +
        width +
        ".png",
      animations: "disabled",
    });
  }
});
