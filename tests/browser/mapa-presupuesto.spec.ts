import { expect, test } from "@playwright/test";

test("El mapa de Madrid a Madrid muestra tres rutas con Plaza Navona sin retirar el límite de 1000 €", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await page.getByRole("button", { name: "Ver 3 rutas", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const field = (name: string) => dialog.getByLabel(name, { exact: true });
  for (const name of ["Ciudad de inicio", "Ciudad de regreso"]) {
    await dialog
      .getByRole("combobox", { name, exact: true })
      .selectOption("madrid");
  }
  await field("Llegada a Europa").fill("2026-12-31");
  await field("Vuelo de regreso").fill("2027-01-25");
  await field("Días al inicio").fill("6");
  await field("Días al final").fill("4");
  await dialog
    .getByRole("combobox", { name: "Tardes libres desde", exact: true })
    .selectOption({ label: "17:00" });
  await expect(field("Viajeros")).toHaveValue("1");
  const budget = dialog.getByLabel("Presupuesto (EUR)");
  await budget.fill("1000");
  await dialog
    .getByLabel("Añadir lugar imprescindible")
    .selectOption("piazza-navona");

  const cards = dialog.getByRole("article");
  await expect(cards).toHaveCount(3);
  for (const card of await cards.all()) {
    await expect(card).toContainText("Supera el límite en");
    await expect(card.getByRole("button", { name: /Elegir ruta/ })).toHaveCount(
      0,
    );
    await expect(card).toContainText("Plaza Navona");
    await expect(card.getByRole("heading")).toHaveText(
      /^Madrid .*Roma .*Madrid$/,
    );
  }
  const map = dialog.getByRole("region", {
    name: "Mapa de las rutas propuestas",
  });
  await expect(map).toBeVisible();
  const line = (n: number) => map.locator("path.trip-line.route-" + n).first();
  for (const n of [1, 2, 3]) await expect(line(n)).toBeVisible();
  await map.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await expect(map.locator(".geo")).toBeInViewport();
  if (process.env.QA_CAPTURE)
    await page.screenshot({
      path:
        process.env.QA_CAPTURE + "navona-" + process.env.QA_BROWSER + ".png",
      animations: "disabled",
    });
  await map.getByRole("button", { name: "Ruta 2", exact: true }).click();
  await expect(line(1)).toHaveAttribute("stroke-opacity", "0.22");
  await expect(line(2)).toHaveAttribute("stroke-opacity", "0.95");
  await expect(line(3)).toHaveAttribute("stroke-opacity", "0.22");
  await map.getByRole("button", { name: "Todas", exact: true }).click();
  for (const n of [1, 2, 3])
    await expect(line(n)).toHaveAttribute("stroke-opacity", "0.95");
  await expect(budget).toHaveValue("1000");
  await dialog
    .getByRole("button", { name: "Ocultar mapa", exact: true })
    .click();
  await cards
    .last()
    .getByRole("button", { name: "Ver ruta 3 en el mapa" })
    .click();
  await expect(map.locator(".geo")).toBeInViewport();
  await expect(
    map.getByRole("button", { name: "Ruta 3", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await dialog
    .getByRole("button", { name: "Ver 3 rutas en el mapa", exact: true })
    .click();
  await expect(
    map.getByRole("button", { name: "Todas", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(budget).toHaveValue("1000");
  await dialog
    .getByRole("button", { name: "Quitar límite", exact: true })
    .click();
  await expect(budget).toHaveValue("");
  await expect(dialog.getByRole("button", { name: /Elegir ruta/ })).toHaveCount(
    3,
  );
});
