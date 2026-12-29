import { expect, test } from "@playwright/test";

test("Desde la portada se comparan los destinos, fechas y viajeros sin perder el plan seleccionado", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  const form = page.getByRole("form", { name: "Planifica tu viaje" });
  const dialog = page.getByRole("dialog");
  const field = (name: string) =>
    form.getByRole("combobox", { name, exact: true });
  const start = field("Ciudad de inicio");
  const end = field("Ciudad de regreso");
  const travelers = field("Viajeros");
  const dates = [
    form.getByLabel("Fecha de llegada"),
    form.getByLabel("Fecha de regreso"),
  ];
  const compare = form.getByRole("button", { name: "Ver 3 rutas" });
  await expect(compare).toBeInViewport();
  await expect(travelers).toHaveValue("1");
  await start.selectOption("paris");
  await end.selectOption("madrid");
  await form.getByRole("button", { name: "Intercambiar ciudades" }).click();
  await expect(start).toHaveValue("madrid");
  await expect(end).toHaveValue("paris");
  await dates[0].fill("2027-04-06");
  await dates[1].fill("2027-04-15");
  await travelers.selectOption("2");
  await expect(form).toContainText("9 días para turismo y traslados");
  await compare.click();
  await expect(dialog.getByLabel("Ciudad de inicio")).toHaveValue("madrid");
  await expect(dialog.getByLabel("Ciudad de regreso")).toHaveValue("paris");
  await expect(dialog.getByLabel("Llegada a Europa")).toHaveValue("2027-04-06");
  await expect(dialog.getByLabel("Vuelo de regreso")).toHaveValue("2027-04-15");
  await expect(dialog.getByLabel("Viajeros")).toHaveValue("2");
  const budget = dialog.getByLabel("Presupuesto (EUR)");
  await expect(budget).toHaveValue("");
  await expect(dialog.getByRole("article")).toHaveCount(3);
  await budget.fill("1000");
  await dialog.getByRole("button", { name: "Quitar límite" }).click();
  await expect(budget).toHaveValue("");
  const options = dialog.getByRole("article");
  await expect(options).toHaveCount(3);
  for (const option of await options.all())
    await expect(option.getByRole("heading")).toHaveText(/^Madrid .*París$/);
  await dialog.getByRole("button", { name: "Elegir ruta 1" }).click();
  await expect(page.locator(".day")).toHaveCount(10);
  await expect(page.locator(".day").last()).toContainText(
    "vuelo a Latinoamérica · París",
  );
  await expect(
    page.getByRole("region", { name: "Entradas por visita" }),
  ).toContainText("2 viajeros");
  await page.locator("nav").getByRole("button", { name: "Explorar" }).click();
  await expect(start).toHaveValue("madrid");
  await expect(end).toHaveValue("paris");
  await start.selectOption("roma");
  await travelers.selectOption("1");
  await dates[1].fill("2027-04-12");
  await compare.click();
  await expect(dialog.getByLabel("Ciudad de inicio")).toHaveValue("roma");
  await dialog.getByRole("button", { name: "Volver a mis destinos" }).click();
  await expect(dialog.getByLabel("Ciudad de inicio")).toHaveValue("madrid");
  await expect(dialog.getByLabel("Viajeros")).toHaveValue("1");
  await expect(dialog.getByLabel("Vuelo de regreso")).toHaveValue("2027-04-12");
  await dialog.getByRole("button", { name: "Cerrar", exact: true }).click();
  await page
    .locator("nav")
    .getByRole("button", { name: "Mi itinerario" })
    .click();
  await expect(page.locator(".day")).toHaveCount(10);
  await expect(
    page.getByRole("region", { name: "Entradas por visita" }),
  ).toContainText("2 viajeros");
});

test("La portada admite viajes sin fechas y avisa si el calendario está incompleto o invertido", async ({
  page,
}) => {
  await page.goto("./");
  const form = page.getByRole("form", { name: "Planifica tu viaje" });
  const compare = form.getByRole("button", { name: "Ver 3 rutas" });
  await form.getByLabel("Fecha de llegada").fill("2027-04-10");
  await compare.click();
  await expect(form.getByRole("alert")).toContainText(
    "Completa las dos fechas",
  );
  await form.getByLabel("Fecha de regreso").fill("2027-04-07");
  await compare.click();
  await expect(form.getByRole("alert")).toContainText("posterior");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await form.getByRole("button", { name: "Borrar fechas" }).click();
  await compare.click();
  await expect(page.getByRole("dialog").getByRole("article")).toHaveCount(3);
});
