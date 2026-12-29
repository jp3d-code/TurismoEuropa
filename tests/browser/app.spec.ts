import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first();
const go = (p: Page, name: string) =>
  p
    .locator("nav")
    .getByRole("button", { name: new RegExp(name) })
    .click();
async function capture(p: Page, file: string) {
  await p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.images)
        .filter((i) => i.getBoundingClientRect().top < innerHeight)
        .map((i) => i.decode().catch(() => {})),
    );
  });
  await p.waitForTimeout(500);
  await p.screenshot({
    path: (process.env.QA_CAPTURE || "docs/capturas/") + file + ".png",
    animations: "disabled",
    style: ".toast{display:none!important}",
  });
}
async function example(p: Page, i: number) {
  await btn(p, "Ejemplos y tutorial").click();
  await p.locator("[role=dialog] .examples button").nth(i).click();
}
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (err) => {
    throw err;
  });
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
test("Explorar sin cuenta, buscar, filtrar y pasar al mismo mapa", async ({
  page: p,
}) => {
  await capture(p, "01-explorar");
  await p.getByLabel("Buscar lugares").fill("París");
  await btn(p, "Descubrir lugares").click();
  const n = await p.locator("article").count();
  expect(n).toBeGreaterThanOrEqual(3);
  await go(p, "Mapa");
  await expect(p.locator(".mapFrame")).toHaveAttribute("data-count", String(n));
  await expect(p.locator(".geoPin.spot").first()).toBeVisible();
  await p.locator('.geoPin.spot[title="Torre Eiffel"]').click();
  await expect(p.getByRole("dialog")).toContainText("explanada");
  await btn(p, "Cerrar").click();
  await go(p, "Explorar");
  await expect(p.getByLabel("Buscar lugares")).toHaveValue("París");
  await btn(p, "Arte").click();
  await expect(p.locator("article[data-place=louvre]")).toHaveCount(1);
  await btn(p, "Limpiar filtros").click();
  await go(p, "Mapa");
  await expect(p.locator(".geoPin.country").first()).toBeVisible();
  await capture(p, "02-mapa");
  await p.locator('.geoPin[title="España"]').click();
  await expect(p.locator('.geoPin.town[title="Madrid"]')).toBeVisible();
  await p.locator('.geoPin.town[title="Madrid"]').click();
  await expect(p.locator('.geoPin.spot[title*="Retiro"]')).toBeVisible();
});
test("Móvil sin ubicación, guardar, añadir y recuperar favoritos al recargar y cambiar modalidad", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await capture(p, "03-movil");
  await p.locator("[data-place=eiffel] .cardLink").click();
  await p
    .getByRole("dialog")
    .getByRole("button", { name: "Guardar", exact: true })
    .last()
    .click();
  await capture(p, "04-ficha-movil");
  await btn(p, "Añadir a mi plan").click();
  await expect(p.getByRole("dialog")).toContainText("Propuesta");
  await btn(p, "Agregar ciudad").click();
  await expect(p.locator(".event.visita")).toContainText("Torre Eiffel");
  await p.reload();
  await p.getByLabel("Modalidad de viaje").selectOption("study");
  await go(p, "Guardados");
  await expect(p.locator("[data-place=eiffel]")).toBeVisible();
  await p.getByLabel("Modalidad de viaje").selectOption("tour");
  await go(p, "Mi itinerario");
  await expect(p.locator(".event.visita")).toContainText("Torre Eiffel");
  await btn(p, "Simulador").click();
  await btn(p, "Resumen").click();
  await expect(p.locator(".donut")).toBeVisible();
  await btn(p, "Preferencias").click();
  await expect(p.getByLabel("Ciudad de origen")).toBeVisible();
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
});
test("Madrid con 15 euros, margen, hora de clase y PDF", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1440, height: 1140 });
  await example(p, 1);
  await expect(p.locator(".window")).toContainText("17:45");
  const matches = await p.locator(".outCost").allTextContents();
  expect(matches.length).toBeGreaterThanOrEqual(2);
  for (const text of matches) {
    const [, h, m] = text.match(/Vuelta (\d{2}):(\d{2})/)!;
    expect(+h * 60 + Number(m)).toBeLessThanOrEqual(1065);
    expect(parseFloat(text.replace("≈ ", ""))).toBeLessThanOrEqual(15);
  }
  await expect(p.locator(".localResults .geoPin.spot")).toHaveCount(2);
  await p.waitForTimeout(1600);
  await capture(p, "05-madrid");
  await p.setViewportSize({ width: 1440, height: 1040 });
  await p.locator("[data-place=retiro] .cardLink").click();
  await expect(p.getByRole("dialog")).toContainText("16:55");
  await capture(p, "06-retiro");
  await btn(p, "Añadir a mi plan").click();
  await btn(p, "Confirmar salida").click();
  await expect(p.locator(".event.margen")).toContainText("16:55");
  await capture(p, "07-entre-clases");
  const pdf = p.waitForEvent("download");
  await btn(p, "Descargar cronograma PDF").click();
  expect(
    readFileSync(await (await pdf).path())
      .subarray(0, 4)
      .toString(),
  ).toBe("%PDF");
  await btn(p, "Simulador").click();
  await p.getByText("Clases y reuniones", { exact: false }).click();
  await p.getByLabel("Desde", { exact: true }).fill("16:00");
  await btn(p, "Reservar horario").click();
  await go(p, "Mi itinerario");
  await expect(p.locator(".event.clase")).toContainText("Clase o reunión");
  await expect(p.locator(".alert").first()).toBeVisible();
  await go(p, "Explorar");
  await expect(p.locator("[data-place=retiro]")).toHaveCount(0);
});
test("Vacaciones, gastos, gráfica, mapa, edición y orden", async ({
  page: p,
}) => {
  await example(p, 2);
  await expect(p.locator(".geoPin.numbered")).toHaveCount(6);
  await expect(p.locator(".donut svg").first()).toBeVisible();
  await capture(p, "08-simulador");
  const old = await p.locator(".donut strong").innerText();
  await btn(p, "Ver 3 rutas").click();
  await expect(p.getByRole("dialog").getByRole("article")).toHaveCount(3);
  await p.getByText("Comparar costos, tiempo y comodidad").click();
  await expect(p.locator(".recharts-radar").first()).toBeVisible();
  await p.waitForTimeout(1500);
  await capture(p, "09-comparador");
  await btn(p, "Cerrar").click();
  await btn(p, "Subir París").click();
  await expect(p.locator(".stopName").nth(1)).toHaveText("París");
  await expect(p.locator(".donut strong")).not.toHaveText(old);
  await btn(p, "Deshacer").click();
  await expect(p.locator(".donut strong")).toHaveText(old);
  await btn(p, "Eliminar París").click();
  await expect(p.locator(".geoPin.numbered")).toHaveCount(5);
  await p.getByLabel("Agregar ciudad").selectOption("paris");
  await btn(p, "Cancelar").click();
  await expect(p.locator(".stopName")).toHaveCount(5);
  await btn(p, "Deshacer").click();
  await go(p, "Presupuesto");
  await capture(p, "10-presupuesto");
  const csv = p.waitForEvent("download");
  await btn(p, "Gastos en CSV").click();
  expect(readFileSync(await (await csv).path(), "utf8")).toContain(
    "Alimentación",
  );
  await go(p, "Mi itinerario");
  await expect(p.locator(".day")).toHaveCount(15);
  await btn(p, "Calendario").click();
  await expect(p.locator(".calendar .day")).toHaveCount(15);
  await btn(p, "Agregar actividad").click();
  await p
    .getByRole("textbox", { name: "Actividad", exact: true })
    .fill("Lectura en el parque");
  await btn(p, "Guardar actividad").click();
  await expect(p.getByText("Lectura en el parque")).toBeVisible();
});

test("Tutorial, dos favoritos y vista nocturna en tablet", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 820, height: 1100 });
  await example(p, 0);
  await btn(p, "Modo oscuro").click();
  for (const id of ["eiffel", "coliseo"]) {
    await p.locator("[data-place=" + id + "] .cardLink").click();
    await p.locator("[role=dialog] .actions .btn").first().click();
    await btn(p, "Cerrar").click();
  }
  await go(p, "Guardados");
  await expect(p.locator("article")).toHaveCount(2);
  await capture(p, "11-guardados-tablet");
  await btn(p, "Crear plan con favoritos").click();
  await expect(p.locator(".event.visita")).toHaveCount(2);
  await btn(p, "Simulador").click();
  await btn(p, "Versiones").click();
  await btn(p, "Guardar versión").click();
  await expect(p.getByRole("dialog").locator("tbody tr")).toHaveCount(1);
  await btn(p, "Cerrar").click();
  await btn(p, "Compartir").click();
  const url = await p.getByLabel("Enlace de planificación").inputValue();
  expect(url).toContain("#viaje=");
  await btn(p, "Cerrar").click();
  await p.goto(url);
  await btn(p, "Cargar configuración").click();
  await btn(p, "Resumen").click();
  await expect(p.locator(".stopName")).toHaveCount(2);
});
test("Filtros, fecha y moneda, incorporar ciudad, rehacer, restablecer y cargar una alternativa", async ({
  page: p,
}) => {
  await btn(p, "Filtros").click();
  await p
    .getByRole("combobox", { name: "País", exact: true })
    .selectOption("España");
  await p.getByRole("combobox", { name: "Entrada (EUR)" }).selectOption("0");
  await btn(p, "Mostrar resultados").click();
  expect(await p.locator("article").count()).toBeGreaterThan(0);
  await expect(p.locator("[data-place=prado]")).toHaveCount(0);
  await example(p, 2);
  await p.getByLabel("Inicio (opcional)").fill("2027-01-08");
  await expect(p.getByLabel("Fin", { exact: true })).toHaveValue("2027-01-22");
  await p.getByLabel("Fin", { exact: true }).fill("2027-01-27");
  await expect(p.getByLabel("Días", { exact: true })).toHaveValue("20");
  await p
    .getByRole("combobox", { name: "Moneda", exact: true })
    .selectOption("USD");
  await expect(p.locator(".donut strong")).toContainText("$");
  await p.getByLabel("Agregar ciudad").selectOption("florencia");
  await btn(p, "Agregar ciudad").click();
  await expect(p.locator(".stopName")).toHaveCount(7);
  await btn(p, "Deshacer").click();
  await expect(p.locator(".stopName")).toHaveCount(6);
  await btn(p, "Rehacer").click();
  await expect(p.locator(".stopName")).toHaveCount(7);
  await btn(p, "Ver 3 rutas").click();
  await btn(p, "Elegir ruta 1").click();
  await btn(p, "Simulador").click();
  await expect(p.getByLabel("Perfil de ruta")).toHaveValue("Económica");
  await btn(p, "Reiniciar").click();
  await btn(p, "Reiniciar itinerario").click();
  await expect(p.locator(".stopName")).toHaveCount(0);
});
test("Mapa como punto de salida y filtros combinados sin geolocalización", async ({
  page: p,
}) => {
  await example(p, 1);
  await p.locator(".window").click();
  await p
    .getByRole("combobox", { name: "Punto de salida" })
    .selectOption("Mapa");
  const map = p.locator(".pick .geo");
  await expect(map).toBeVisible();
  await map.click({ position: { x: 180, y: 170 } });
  await expect(
    p.getByRole("combobox", { name: "Punto de salida" }),
  ).toHaveValue("Mapa");
  await btn(p, "Ver planes").click();
  await expect(p.locator(".studyTop")).toContainText("Punto del mapa");
  await btn(p, "Naturaleza").click();
  await btn(p, "Filtros").click();
  await p.getByRole("combobox", { name: "Entrada (EUR)" }).selectOption("0");
  await p
    .getByRole("combobox", { name: "Tiempo de visita" })
    .selectOption("90");
  await btn(p, "Mostrar resultados").click();
  const count = await p.locator("article").count();
  expect(count).toBeGreaterThan(0);
  await go(p, "Mapa");
  await expect(p.locator(".mapFrame")).toHaveAttribute(
    "data-count",
    String(count),
  );
});
