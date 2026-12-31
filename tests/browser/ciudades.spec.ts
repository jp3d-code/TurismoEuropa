import { expect, test } from "@playwright/test";

test("Agregar ciudades y visitas mantiene los compromisos y permite cambiar un traslado", async ({
  page,
}) => {
  const mobile = process.env.QA_BROWSER === "webkit";
  await page.setViewportSize(
    mobile ? { width: 390, height: 844 } : { width: 1360, height: 900 },
  );
  const capture = async (name: string) => {
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    const dialog = page.getByRole("dialog");
    if (await dialog.count())
      expect(
        await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      ).toBe(true);
    if (process.env.QA_CAPTURE)
      await page.screenshot({
        path:
          process.env.QA_CAPTURE + (mobile ? "movil-" : "web-") + name + ".png",
        animations: "disabled",
        style: ".toast {display:none!important}",
      });
  };
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.goto("./");
  const form = page.getByRole("form", { name: "Planifica tu viaje" });
  const dialog = page.getByRole("dialog");
  const add = async (search: string, name: RegExp) => {
    await page
      .getByRole("button", { name: "Agregar ciudad", exact: true })
      .first()
      .click();
    await dialog.getByLabel("Buscar ciudad o país").fill(search);
    await dialog.getByRole("button", { name }).click();
  };
  const confirm = async () => {
    await expect(dialog.getByText("Buscar alternativa")).toHaveCount(0);
    await expect(dialog.getByText("Saldo")).toHaveCount(0);
    await dialog
      .getByRole("button", { name: "Agregar ciudad", exact: true })
      .click();
    await expect(dialog).toHaveCount(0);
  };
  await form
    .getByRole("combobox", { name: "Ciudad de inicio", exact: true })
    .selectOption("madrid");
  await form
    .getByRole("combobox", { name: "Ciudad de regreso", exact: true })
    .selectOption("barcelona");
  await form.getByLabel("Fecha de llegada").fill("2026-12-30");
  await form.getByLabel("Fecha de regreso").fill("2027-01-25");
  await form.getByLabel("Viajeros").selectOption("2");
  await form.getByLabel("Días en la ciudad de inicio").fill("10");
  await form.getByLabel("Días en la ciudad de regreso").fill("2");
  await expect(form).toContainText("14 días para turismo");
  await capture("inicio");
  await add("paris", /^París/);
  await dialog
    .getByRole("button", { name: "Agregar París sin visitas" })
    .click();
  await expect(dialog).toContainText("Madrid → París → Barcelona");
  await confirm();
  await add("roma", /^Roma/);
  await expect(dialog).toContainText("Jardines del Vaticano");
  await expect(dialog).toContainText("Basílica de San Pedro");
  await capture("roma");
  await dialog.getByRole("button", { name: /Museos Vaticanos/ }).click();
  await expect(
    dialog.locator("a[href*='tickets.museivaticani.va']").first(),
  ).toHaveAttribute("target", "_blank");
  await dialog.getByRole("button", { name: "Añadir a mi plan" }).click();
  await expect(dialog).toContainText("Madrid → París → Roma → Barcelona");
  await capture("propuesta");
  await confirm();
  await page.reload();
  const work = page.locator("details.workDays");
  await expect(work).toHaveCount(2);
  await expect(work.first().locator("summary")).toContainText(
    "Días 1 al 10 · Madrid",
  );
  await expect(work.last().locator("summary")).toContainText(
    "Días 25 al 26 · Barcelona",
  );
  await expect(page.locator(".day:visible")).toHaveCount(15);
  await expect(page.locator(".day:visible").first()).toContainText(
    "Día 11 · París",
  );
  await capture("itinerario");
  await work.first().locator("summary").click();
  await expect(work.first().locator(".day:visible")).toHaveCount(10);
  await work.first().locator("summary").click();
  await page.getByRole("button", { name: "Ver 3 rutas" }).click();
  await expect(dialog.getByRole("article")).toHaveCount(3);
  await dialog.getByRole("button", { name: "Cerrar", exact: true }).click();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Mapa" })
    .click();
  await expect(page.locator(".mapPage .trip-line").first()).toBeVisible();
  await expect(page.getByLabel("Tramo del viaje")).toHaveValue("0");
  for (let i = 1; i <= 3; i++)
    await expect(
      page.locator(".mapPage .trip-line.route-" + i).first(),
    ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Consultar en Iberia/ }).first(),
  ).toBeVisible();
  await capture("mapa");
  await page.getByRole("button", { name: /Elegir traslado/ }).click();
  await expect(
    page.getByRole("button", { name: "Usar traslado automático" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Usar traslado automático" }),
  ).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Mi itinerario" })
    .click();
  await expect(page.locator(".itineraryCities")).toContainText("4 ciudades");
  await expect(page.locator(".day").last()).toContainText(
    "vuelo a Latinoamérica · Barcelona",
  );
  for (const doc of ["cronograma", "presupuesto"]) {
    const d = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Descargar " + doc + " PDF" })
      .click();
    const pdf = await d;
    expect(await pdf.failure()).toBeNull();
    if (doc === "cronograma") {
      const { readFile } = await import("node:fs/promises");
      expect((await readFile(await pdf.path())).toString("latin1")).toContain(
        "/URI (https://tickets.museivaticani.va/home/calendar/visit/MV-Biglietti/1",
      );
    }
    if (process.env.QA_CAPTURE)
      await pdf.saveAs(
        process.env.QA_CAPTURE + (mobile ? "movil-" : "web-") + doc + ".pdf",
      );
  }
  await page.getByRole("button", { name: "Ver Diagrama de Gantt" }).click();
  await page.getByRole("button", { name: /^Roma/ }).first().click();
  await expect(
    page.getByRole("group", { name: "Actividades en Roma" }),
  ).toContainText("Museos Vaticanos");
  await capture("gantt");
});
