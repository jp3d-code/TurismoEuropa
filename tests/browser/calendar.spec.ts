import { test, expect } from "@playwright/test";
test("Calendario de regreso, compromisos, mapa y limpieza del recorrido en móvil", async ({
  page,
}) => {
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const field = (name: string) =>
    name.startsWith("Ciudad")
      ? page.getByRole("combobox", { name, exact: true })
      : page.getByLabel(name, { exact: true });
  const dialog = page.getByRole("dialog");
  const save = async (id: string) => {
    const prefix = process.env.QA_BROWSER === "webkit" ? "wk-" : "";
    await page.screenshot({
      path: "tmp/review/" + prefix + id + ".png",
      animations: "disabled",
    });
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBeTruthy();
  };
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await btn("Ver 3 rutas").click();
  await field("Ciudad de inicio").selectOption("madrid");
  await field("Ciudad de regreso").selectOption("paris");
  await btn("Intercambiar ciudades").click();
  await expect(field("Ciudad de inicio")).toHaveValue("paris");
  await btn("Intercambiar ciudades").click();
  await field("Llegada a Europa").fill("2027-04-06");
  await field("Vuelo de regreso").fill("2027-04-15");
  await field("Días al inicio").fill("2");
  await field("Días al final").fill("2");
  await expect(dialog).toContainText("5 días para turismo y traslados");
  await save("calendario");
  await field("Vuelo de regreso").fill("2027-04-10");
  await expect(dialog).toContainText("Falta un día");
  await expect(dialog.getByRole("article")).toHaveCount(0);
  await field("Vuelo de regreso").fill("2027-04-15");
  await expect(dialog.getByRole("article")).toHaveCount(3);
  await expect(btn("Ocultar mapa")).toHaveAttribute("aria-expanded", "true");
  const region = page.getByRole("region", {
    name: "Mapa de las rutas propuestas",
  });
  await expect(region.locator("path.trip-line.route-3").first()).toBeVisible();
  await region.evaluate((e) => e.scrollIntoView({ block: "center" }));
  await save("mapa-conjunto");
  await btn("Elegir ruta 2").click();
  const days = page.locator(".day");
  await expect(days).toHaveCount(10);
  for (const i of [0, 1, 7, 8])
    await expect(days.nth(i)).toContainText("Trabajo, estudios o competencia");
  await expect(days.last()).toContainText(
    "Día reservado para el vuelo a Latinoamérica · París",
  );
  await expect(days.last().locator(".visita,.trayecto")).toHaveCount(0);
  await btn("Agregar actividad").click();
  await dialog.getByRole("spinbutton", { name: "Día", exact: true }).fill("10");
  await expect(btn("Guardar actividad")).toBeDisabled();
  await expect(dialog).toContainText("El último día está reservado");
  await btn("Cerrar").click();
  await btn("Limpiar recorrido").click();
  await btn("Cancelar").click();
  await expect(days).toHaveCount(10);
  await btn("Ver 3 rutas").click();
  await dialog
    .getByRole("button", { name: "Limpiar recorrido", exact: true })
    .click();
  await btn("Sí, limpiar").click();
  await expect(field("Ciudad de inicio")).toHaveValue("");
  await expect(field("Ciudad de regreso")).toHaveValue("");
  await expect(field("Vuelo de regreso")).toHaveValue("2027-04-15");
  await btn("Cerrar").click();
  await expect(days).toHaveCount(0);
  await btn("Ver 3 rutas").click();
  await btn("Usar días sin fechas").click();
  await field("Días para turismo").fill("3");
  await expect(dialog).toContainText("8 días en Europa");
});
