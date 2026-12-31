import { expect, test } from "@playwright/test";

test("El directorio distingue la taquilla de la ficha y conserva solo las últimas consultas", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const button = (name: RegExp) => page.getByRole("button", { name });
  const url = "https://tickets.hh.gr/en/venues/acropolis-of-athens-tickets";
  await context.route(url, (r) =>
    r.fulfill({ status: 200, body: "Portal de venta de prueba" }),
  );
  await page.goto("./");
  await page.locator("nav").getByRole("button", { name: "Guardados" }).click();
  await button(/^Boletos · 0/).click();
  const field = page.getByRole("searchbox", { name: "Buscar taquilla" });
  await field.fill("acropolis");
  const result = page.getByRole("list", { name: "Directorio de taquillas" });
  const recent = page.getByRole("list", { name: "Últimas consultas" });
  await expect(result.getByRole("listitem")).toHaveCount(1);
  await result.getByRole("button", { name: /Acrópolis/ }).click();
  const link = page.getByRole("dialog").locator("a[href='" + url + "']");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  const open = async (target: typeof link) => {
    const next = context.waitForEvent("page");
    await target.click();
    const portal = await next;
    await portal.waitForURL(url);
    await portal.close();
  };
  await open(link);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cerrar", exact: true })
    .click();
  await button(/^Boletos · 1/).click();
  await expect(recent).toContainText("Acrópolis");
  await open(recent.getByRole("link"));
  await expect(recent.getByRole("listitem")).toHaveCount(1);
  await page.reload();
  await button(/^Boletos · 1/).click();
  await expect(recent).toContainText("Última consulta");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBeTruthy();
  if (process.env.QA_CAPTURE)
    await page.screenshot({
      path:
        process.env.QA_CAPTURE + "boletos-" + process.env.QA_BROWSER + ".png",
    });
  await button(/Borrar historial de boletos/).click();
  await button(/Confirmar borrado/).click();
  await expect(button(/^Boletos · 0/)).toBeVisible();
  await expect(button(/^Historial · 1/)).toBeVisible();
});
