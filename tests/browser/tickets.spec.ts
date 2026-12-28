import { expect, test } from "@playwright/test";
import { example, share, withTrip } from "../../src/models/plan";

test.use({ viewport: { width: 390, height: 844 } });

test("El presupuesto en móvil permite ajustar entradas sin modificar al grupo", async ({
  page,
}) => {
  const p = withTrip(example(0), {
    days: 2,
    route: ["madrid"],
    visits: ["prado", "retiro"],
  });
  await page.goto("./" + share(p));
  await page.getByRole("button", { name: "Cargar configuración" }).click();
  await page
    .locator("nav")
    .getByRole("button", { name: "Presupuesto" })
    .click();
  const panel = page.getByRole("region", { name: "Entradas por visita" });
  const count = panel.getByLabel("Entradas para Museo del Prado", {
    exact: true,
  });
  const free = panel.getByLabel("Entradas para Parque de El Retiro", {
    exact: true,
  });
  await expect(count).toHaveValue("1");
  await expect(panel).toContainText("Total de entradas · 15");
  await count.fill("3");
  await expect(panel).toContainText("Total de entradas · 45");
  await expect(free).toHaveValue("1");
  await free.fill("4");
  await expect(panel).toContainText("Total de entradas · 45");
  await expect(
    page.getByRole("heading", { name: "Gastos de 1 viajero", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(count).toHaveValue("3");
  await panel
    .getByRole("button", { name: "Restar una entrada para Museo del Prado" })
    .click();
  await expect(panel).toContainText("Total de entradas · 30");
  await panel
    .getByRole("button", { name: "Usar viajeros para Museo del Prado" })
    .click();
  await expect(count).toHaveValue("1");
  await expect(panel).toContainText("Total de entradas · 15");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
});
