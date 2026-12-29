import { expect, test, type Page } from "@playwright/test";

function setup(page: Page) {
  const form = page.getByRole("form", { name: "Planifica tu viaje" });
  const dialog = page.getByRole("dialog");
  const city = (name: string) => form.getByRole("combobox", { name });
  const first = city("Ciudad de inicio");
  const last = city("Ciudad de regreso");
  const days = (stage: string) =>
    form.getByRole("spinbutton", { name: "Días en la ciudad de " + stage });
  const compare = form.getByRole("button", { name: "Ver 3 rutas" });
  const nav = (name: string) =>
    page
      .locator("nav")
      .getByRole("button", { name, exact: name !== "Explorar" });
  return { form, dialog, first, last, days, compare, nav };
}

test("Barcelona y París conservan las fechas, las paradas y los días en ambos formularios al volver y recargar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  const { form, dialog, first, last, days, compare, nav } = setup(page);
  await first.selectOption("barcelona");
  await last.selectOption("paris");
  await days("inicio").fill("2");
  await form.getByRole("button", { name: "Añadir un día al regreso" }).click();
  await form.getByLabel("Fecha de llegada").fill("2027-04-06");
  await form.getByLabel("Fecha de regreso").fill("2027-04-15");
  await expect(form).toContainText("6 días para turismo y traslados");
  const swap = form.getByRole("button", { name: "Intercambiar ciudades" });
  await swap.click();
  await expect(first).toHaveValue("paris");
  await expect(days("inicio")).toHaveValue("1");
  await expect(days("regreso")).toHaveValue("2");
  await swap.click();
  await compare.click();
  await expect(dialog.getByLabel("Días al inicio")).toHaveValue("2");
  await expect(dialog.getByLabel("Días al final")).toHaveValue("1");
  await dialog.getByLabel("Días al final").fill("2");
  await dialog.getByLabel("Presupuesto (EUR)").fill("3000");
  await dialog.getByLabel("Añadir parada intermedia").selectOption("roma");
  await dialog
    .getByLabel("Añadir lugar imprescindible")
    .selectOption("coliseo");
  await dialog.getByRole("button", { name: "Cerrar", exact: true }).click();
  await expect(days("regreso")).toHaveValue("2");
  await expect(form).toContainText("5 días para turismo y traslados");
  await expect(form).toContainText("Paradas · Roma");
  await page.reload();
  await expect(first).toHaveValue("barcelona");
  await expect(last).toHaveValue("paris");
  await expect(days("inicio")).toHaveValue("2");
  await expect(days("regreso")).toHaveValue("2");
  await page.getByLabel("Buscar lugares").fill("Madrid");
  await compare.click();
  await expect(dialog.getByLabel("Ciudad de inicio")).toHaveValue("barcelona");
  await expect(dialog.getByLabel("Ciudad de regreso")).toHaveValue("paris");
  await expect(dialog.getByLabel("Presupuesto (EUR)")).toHaveValue("3000");
  await expect(
    dialog.getByRole("button", { name: "Quitar parada en Roma" }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Quitar Coliseo" }),
  ).toBeVisible();
  await dialog.getByLabel("Añadir parada intermedia").selectOption("venecia");
  const options = dialog.getByRole("article");
  await expect(options.first()).toBeVisible();
  for (const option of await options.all()) {
    await expect(option.getByRole("heading")).toHaveText(/^Barcelona .*París$/);
    await expect(option.getByRole("heading")).toContainText("Roma");
    await expect(option.getByRole("heading")).toContainText("Venecia");
  }
  await dialog.getByRole("button", { name: "Elegir ruta 1" }).click();
  await expect(page.locator(".day")).toHaveCount(10);
  await expect(page.locator(".day").first()).toContainText("Barcelona");
  await expect(page.locator(".day").last()).toContainText(
    "vuelo a Latinoamérica · París",
  );
  await nav("Explorar").click();
  await expect(form).toContainText("Roma");
  await expect(form).toContainText("Venecia");
  await expect(first).toHaveValue("barcelona");
  await expect(last).toHaveValue("paris");
  await expect(days("inicio")).toHaveValue("2");
  await expect(days("regreso")).toHaveValue("2");
});

test("Una visita desde el catálogo se intercala sin cambiar las ciudades elegidas en portada", async ({
  page,
}) => {
  await page.goto("./");
  const { first, last, dialog, nav, compare } = setup(page);
  await compare.click();
  await dialog.getByLabel("Ciudad de inicio").selectOption("barcelona");
  await dialog.getByLabel("Ciudad de regreso").selectOption("paris");
  await dialog.getByRole("button", { name: "Cerrar", exact: true }).click();
  await expect(first).toHaveValue("barcelona");
  await expect(last).toHaveValue("paris");
  await page.getByLabel("Buscar lugares").fill("Roma");
  await expect(first).toHaveValue("barcelona");
  await page.locator("[data-place=coliseo] .cardLink").click();
  await dialog.getByRole("button", { name: "Añadir a mi plan" }).click();
  await expect(dialog).toContainText("Barcelona → Roma → París");
  await dialog.getByRole("button", { name: "Agregar ciudad" }).click();
  await expect(page.locator(".day").first()).toContainText("Barcelona");
  await expect(page.locator(".day").last()).toContainText(
    "vuelo a Latinoamérica · París",
  );
  await nav("Explorar").click();
  await page.reload();
  await expect(first).toHaveValue("barcelona");
  await expect(last).toHaveValue("paris");
  await compare.click();
  const proposals = dialog.getByRole("article");
  await expect(proposals).toHaveCount(3);
  for (const card of await proposals.all())
    await expect(card.getByRole("heading")).toHaveText(
      /^Barcelona → .*Roma.* → París$/,
    );
});
