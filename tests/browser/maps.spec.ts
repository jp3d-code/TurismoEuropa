import { expect, test } from "@playwright/test";

test("Las tres rutas se distinguen en un mismo mapa y el recorrido elegido se conserva en Mapa", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("./");
  await button("Ver 3 rutas").click();
  await button("Ver rutas en el mapa").click();
  const map = page.getByRole("region", {
    name: "Mapa de las rutas propuestas",
  });
  const colors = new Set();
  for (let n = 1; n <= 3; n++) {
    const line = map.locator("path.trip-line.route-" + n).first();
    await expect(line).toBeVisible();
    colors.add(await line.getAttribute("stroke"));
  }
  expect(colors.size).toBe(3);
  await button("Ruta 2").click();
  await expect(map.locator(".geoPin.numbered").first()).toBeVisible();
  await expect(map.locator("path.route-1").first()).toHaveAttribute(
    "stroke-opacity",
    "0.22",
  );
  await button("Todas").click();
  await expect(map.locator("path.route-1").first()).toHaveAttribute(
    "stroke-opacity",
    "0.95",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await button("Ocultar mapa").click();
  await button("Elegir ruta 1").click();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Mapa" })
    .click();
  await expect(button("Mi recorrido")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".mapPage .geoPin.numbered").first()).toBeVisible();
  await expect(page.locator(".mapPage .trip-line").first()).toBeVisible();
  await button("Lugares").click();
  await expect(button("Lugares")).toHaveAttribute("aria-pressed", "true");
  await button("Mi recorrido").click();
  await expect(page.locator(".mapPage .trip-line").first()).toBeVisible();
  for (let n = 1; n <= 3; n++)
    await expect(
      map.locator("path.trip-line.route-" + n).first(),
    ).toBeVisible();
  await button("Ruta 3").click();
  await expect(map.locator("path.route-1").first()).toHaveAttribute(
    "stroke-opacity",
    "0.22",
  );
  await button("Elegir ruta 3").click();
  await expect(
    map.getByRole("button", { name: "Resaltar ruta 3" }),
  ).toContainText("En tu plan");
  await page.reload();
  await expect(
    map.getByRole("button", { name: "Resaltar ruta 3" }),
  ).toContainText("En tu plan");
  await page
    .locator("nav")
    .getByRole("button", { name: "Presupuesto" })
    .click();
  await expect(page.locator(".itineraryCities")).toContainText(
    "Ruta 3 · Roma → Florencia → Venecia",
  );
});

test("Los trayectos de ida y vuelta de una tarde siguen visibles sin teselas externas", async ({
  page,
}) => {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.abort(),
  );
  await page.goto("./");
  await page
    .getByRole("banner")
    .getByRole("button", { name: "Ejemplos y tutorial" })
    .click();
  await page.locator("[role=dialog] .examples button").nth(1).click();
  await page.getByRole("button", { name: "Ver 3 rutas", exact: true }).click();
  await page
    .getByRole("button", { name: "Ver rutas en el mapa", exact: true })
    .click();
  const region = page.getByRole("region", {
    name: "Mapa de las rutas propuestas",
  });
  await expect(
    region.locator(".leaflet-baseGeografica-pane path").first(),
  ).toBeAttached();
  const pair = region.locator("path.trip-line.route-1");
  await expect(pair).toHaveCount(2);
  await expect(pair.nth(0)).toBeVisible();
  await expect(pair.nth(1)).toBeVisible();
  expect(await pair.nth(0).getAttribute("d")).not.toEqual(
    await pair.nth(1).getAttribute("d"),
  );
});
