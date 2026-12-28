import { expect, test } from "@playwright/test";
import { example, share } from "../../src/models/plan";

test.use({ viewport: { width: 390, height: 844 } });

test("Un enlace compartido permite volver a Explorar sin recargar la propuesta", async ({
  page,
}) => {
  await page.goto("./?lang=es" + share(example(2)));
  await page.getByRole("button", { name: "Cargar configuración" }).click();
  await expect(page.locator(".planner")).toBeVisible();
  await expect(page).toHaveURL(/\?lang=es$/);
  await page.goBack();
  await expect(page.locator('nav [aria-current="page"]')).toContainText(
    "Explorar",
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goForward();
  await expect(page.locator(".planner")).toBeVisible();
});

test("Atrás y Adelante recorren el simulador sin deshacer cambios del plan", async ({
  page,
}) => {
  await page.goto("./");
  await page
    .locator("nav")
    .getByRole("button", { name: "Presupuesto" })
    .click();
  await page
    .getByRole("button", { name: "Simulador", exact: true })
    .first()
    .click();
  const tabs = page.locator(".planner .tabs");
  const map = tabs.getByRole("button", { name: "Mapa" });
  await expect(map).toHaveAttribute("aria-pressed", "true");
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Presupuesto", exact: true }),
  ).toBeVisible();
  await page.goForward();
  await expect(map).toHaveAttribute("aria-pressed", "true");
  await tabs.getByRole("button", { name: "Preferencias" }).click();
  const origin = page.getByLabel("Ciudad de origen", { exact: true });
  await origin.fill("Arequipa");
  await page.goBack();
  await expect(map).toHaveAttribute("aria-pressed", "true");
  await page.goForward();
  await expect(origin).toHaveValue("Arequipa");
  await page.getByRole("button", { name: "Deshacer", exact: true }).click();
  await expect(origin).not.toHaveValue("Arequipa");
  await page.getByRole("button", { name: "Volver", exact: true }).click();
  await expect(map).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Volver", exact: true }).click();
  await expect(page.locator('nav [aria-current="page"]')).toContainText(
    "Presupuesto",
  );
});

test("Atrás cierra la ficha, conserva favoritos y no duplica las páginas", async ({
  page,
}) => {
  await page.goto("./");
  const pin = page.locator("[data-place=eiffel] .cardLink");
  await pin.click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("button", { name: "Guardar", exact: true })
    .last()
    .click();
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await page.goForward();
  await expect(dialog).toContainText("Torre Eiffel");
  await dialog.getByRole("button", { name: "Cerrar", exact: true }).click();
  await page
    .locator("nav")
    .getByRole("button", { name: /Guardados/ })
    .click();
  await expect(pin).toBeVisible();
  await page.goBack();
  await expect(page.locator('nav [aria-current="page"]')).toContainText(
    "Explorar",
  );
  await expect(dialog).toHaveCount(0);
});
