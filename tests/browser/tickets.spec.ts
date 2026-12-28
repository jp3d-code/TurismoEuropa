import { expect, test } from "@playwright/test";
import { example, share, withTrip } from "../../src/models/plan";

test.use({ viewport: { width: 390, height: 844 } });

test("Al elegir una ruta se pueden ajustar las entradas desde el itinerario", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Ver 3 rutas", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Añadir lugar imprescindible").selectOption("prado");
  await dialog.getByRole("button", { name: "Elegir ruta 1" }).click();

  const panel = page.getByRole("region", { name: "Entradas por visita" });
  const toggle = panel.getByRole("button", {
    name: "Ajustar entradas por visita",
  });
  await expect(toggle).toBeInViewport();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toContainText("1 viajero");
  await toggle.click();
  const count = panel.getByLabel("Entradas para Museo del Prado", {
    exact: true,
  });
  await expect(count).toHaveValue("1");
  const total = panel.locator("strong[aria-live]");
  const original = await total.innerText();
  await count.fill("3");
  await expect(total).not.toHaveText(original);
  const updated = await total.innerText();
  await expect(
    page.locator(".visita").filter({ hasText: "Museo del Prado" }),
  ).toContainText("3 entradas");
  await expect(panel).toContainText("1 viajero");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await toggle.click();
  await expect(count).toBeHidden();
  await page
    .locator("nav")
    .getByRole("button", { name: "Presupuesto" })
    .click();
  await expect(count).toHaveValue("3");
  await expect(total).toHaveText(updated);
});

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
