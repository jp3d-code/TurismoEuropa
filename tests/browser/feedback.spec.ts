import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "horas libres en Europa",
  );
  await expect(page.locator(".scenery img")).toHaveJSProperty("complete", true);
  expect(
    await page
      .locator(".scenery img")
      .evaluate((img: HTMLImageElement) => img.naturalWidth),
  ).toBeGreaterThan(0);
});

test("Varsovia muestra PLN en la tarjeta y en la ficha y conserva el presupuesto en EUR", async ({
  page,
}) => {
  await page.getByLabel("Buscar lugares").fill("Varsovia");
  const card = page.locator("[data-place=copernico] .cardLink");
  await expect(card).toContainText("PLN");
  await card.click();
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText("PLN");
  await expect(modal).toContainText("11 €");
  await expect(modal).toContainText("por confirmar");
  await expect(modal.getByRole("link", { name: /BCE/ })).toBeVisible();
  await page.goBack();
  await expect(modal).toHaveCount(0);
  await page.getByRole("button", { name: "Un día", exact: true }).click();
  await expect(modal.getByLabel("¿Desde dónde sales?")).toHaveValue("varsovia");
  await expect(modal.getByLabel("Presupuesto (EUR)")).toHaveValue("40");
  await expect(modal).toContainText("PLN");
});

test("Las tres ventanas de tiempo se pueden editar y una salida sin gasto ofrece El Retiro", async ({
  page,
}) => {
  const modal = page.getByRole("dialog");
  await page.getByLabel("Buscar lugares").fill("Madrid");
  await page
    .getByRole("button", { name: "Fin de semana", exact: true })
    .click();
  const when = modal.getByLabel("¿Cuánto tiempo tienes?");
  await expect(when).toHaveValue("2");
  await when.selectOption("1");
  await modal.getByLabel("Presupuesto (EUR)").fill("0");
  await when.selectOption("0");
  await expect(modal.getByLabel("Presupuesto (EUR)")).toHaveValue("0");
  await modal.getByRole("button", { name: "Ver visitas que encajan" }).click();
  await expect(page.locator(".window")).toContainText("17:45");
  await expect(page.locator("[data-place=retiro] .cardLink")).toBeVisible();
  await expect(page.locator("[data-place=prado] .cardLink")).toHaveCount(0);
  await page.getByLabel("Modalidad de viaje").selectOption("tour");
  await expect(
    page.getByRole("button", { name: "Una tarde", exact: true }),
  ).toBeVisible();
});

test("Ámsterdam ofrece un límite de hospedaje y permite confirmar una visita", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "Ejemplos y tutorial", exact: true })
    .first()
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Tengo días extra/ })
    .click();
  await page
    .locator("nav")
    .getByRole("button", { name: "Mi itinerario" })
    .click();
  await page.getByRole("button", { name: /Ideas para tu presupuesto/ }).click();
  await page
    .getByRole("combobox", { name: "Destino", exact: true })
    .selectOption("amsterdam");
  await expect(
    page.getByRole("heading", { name: "Hospedaje en Ámsterdam" }),
  ).toBeVisible();
  await expect(page.getByText(/Hasta .* por noche/)).toBeVisible();
  const link = await page
    .getByRole("link", { name: /Booking/ })
    .getAttribute("href");
  expect(new URL(link!).searchParams.get("ss")).toContain("Ámsterdam");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page
    .getByRole("button", {
      name: /Ver propuesta para Museo Nacional de Ámsterdam/,
    })
    .click();
  await page.getByRole("button", { name: "Confirmar visita" }).click();
  await expect(page.locator(".event.visita")).toContainText(
    "Museo Nacional de Ámsterdam",
  );
});
