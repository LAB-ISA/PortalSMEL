import { expect, test } from "@playwright/test";

test.describe("resultados", () => {
  test("lista os campeões e leva à classificação completa do evento", async ({ page }) => {
    await page.goto("/resultados");
    await expect(page.getByRole("heading", { level: 1, name: "Resultados" })).toBeVisible();
    await expect(page.getByText("Bacaxá FC")).toBeVisible();
    await expect(page.getByText("Escolinha Saquá")).toBeVisible();

    await page.getByRole("link", { name: /Ver classificação completa de Copa Saquarema de Futsal 2026/ }).click();
    await expect(page).toHaveURL(/\/resultados\/copa-de-futsal-2026$/);
    await expect(page.getByRole("heading", { level: 1, name: "Copa Saquarema de Futsal 2026" })).toBeVisible();
  });

  test("pódio lê na ordem 1º, 2º e 3º e o restante segue abaixo", async ({ page }) => {
    await page.goto("/resultados/copa-de-futsal-2026");
    const categoria = page.getByRole("region", { name: /Adulto Masculino/ });
    const podio = categoria.getByRole("list").first().getByRole("listitem");
    await expect(podio).toHaveCount(3);
    await expect(podio.nth(0)).toContainText("1º lugar:Bacaxá FC");
    await expect(podio.nth(1)).toContainText("2º lugar:Unidos de Itaúna");
    await expect(podio.nth(2)).toContainText("3º lugar:Jaconé Futsal");
    await expect(categoria.getByText("Vilatur EC")).toBeVisible();
  });
});
