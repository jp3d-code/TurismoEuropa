import { expect, test } from "@playwright/test";
import {
  duration,
  example,
  share,
  time,
  withTrip,
} from "../../src/models/plan";
import { simulate } from "../../src/engine/schedule";

test("Gantt de 27 días con traslados, visitas en el mismo día y días libres", async ({
  page,
}) => {
  const plan = withTrip(example(2), {
    days: 27,
    budget: 0,
    travelers: 2,
    route: ["madrid", "paris", "roma", "barcelona"],
    visits: [
      "prado",
      "retiro",
      "eiffel",
      "louvre",
      "coliseo",
      "museos-vaticanos",
      "san-pedro",
      "sagrada-familia",
    ],
    calendar: {
      startCity: "madrid",
      returnCity: "barcelona",
      startDays: 10,
      endDays: 2,
      freeFrom: 17 * 60,
    },
  });
  await page.goto("./" + share(plan));
  await page.getByRole("button", { name: "Cargar configuración" }).click();
  await page
    .locator("nav")
    .getByRole("button", { name: "Mi itinerario" })
    .click();
  await page.getByRole("button", { name: "Ver Diagrama de Gantt" }).click();
  const chart = page.getByRole("region", { name: "Cronograma de alto nivel" });
  const first = simulate(plan).items.find((a) => a.kind === "trayecto")!;
  const transfer = chart.getByRole("button", { name: first.title });
  await expect(transfer).toContainText(
    time(first.start) + "–" + time(first.start + first.duration),
  );
  await expect(transfer).toContainText(duration(first.duration));
  await chart.getByRole("button", { name: "Desplegar todo" }).click();
  const paris = chart.getByRole("group", { name: "Actividades en París" });
  await expect(paris).toContainText(/días? libres?/);
  const visit = paris.getByRole("button", { name: /Torre Eiffel/ });
  await expect(visit).toContainText("D" + first.day + " ·");
  await expect(chart.locator("[data-track] [title]")).toHaveCount(0);
  const before = await transfer.locator("[data-gantt-bar]").boundingBox();
  const after = await visit.locator("[data-gantt-bar]").boundingBox();
  expect(before!.x + before!.width).toBeLessThanOrEqual(after!.x);
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(transfer).toBeVisible();
  expect(
    await chart.evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBeTruthy();
  await visit.click();
  await expect(chart.getByLabel("Día del cronograma")).toHaveValue(
    String(first.day),
  );
  await chart.getByRole("button", { name: "Por horas" }).click();
  const list = chart.getByRole("list", { name: "Actividades del día" });
  await expect(list).toContainText(first.title);
  await expect(list).toContainText("Torre Eiffel");
  expect(
    await chart.evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBeTruthy();
});
