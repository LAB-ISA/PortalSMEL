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
    await expect(categoria.locator("ol[start='4']")).toContainText("4ºVilatur EC");
  });

  test("acompanhe o evento: Instagram, compartilhar no WhatsApp, copiar link e notícias", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/resultados/copa-de-futsal-2026");
    const secao = page.getByRole("region", { name: "Acompanhe o evento" });
    await expect(secao.getByRole("link", { name: /Seguir no Instagram/ })).toHaveAttribute("target", "_blank");

    // Não sai para a internet: responde o wa.me aqui mesmo e confere o link montado pelo portal.
    let linkAberto = "";
    await context.route("https://wa.me/**", (rota) => {
      linkAberto = rota.request().url();
      return rota.fulfill({ status: 200, body: "ok" });
    });
    const [janela] = await Promise.all([context.waitForEvent("page"), secao.getByRole("button", { name: "WhatsApp" }).click()]);
    await expect.poll(() => linkAberto).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(decodeURIComponent(linkAberto)).toContain("campeão Bacaxá FC");
    expect(decodeURIComponent(linkAberto)).toContain("/resultados/copa-de-futsal-2026");
    await janela.close();

    await secao.getByRole("button", { name: "Copiar link" }).click();
    await expect(secao.getByRole("status")).toHaveText("Link copiado.");
    await expect(secao.getByRole("link", { name: /Bacaxá FC é campeão/ })).toBeVisible();
  });

  test("tabela completa: classificação por grupo, jogos por rodada e mata-mata", async ({ page }) => {
    await page.goto("/resultados/copa-de-futsal-2026");
    const categoria = page.getByRole("region", { name: /Adulto Masculino/ });

    const grupoA = categoria.getByRole("table", { name: /Grupo A/ });
    const lider = grupoA.getByRole("row").nth(1);
    await expect(lider.getByRole("rowheader")).toContainText("Bacaxá FC");
    await expect(lider.getByRole("cell").first()).toHaveText("7");

    await expect(categoria.getByText("3ª rodada")).toBeVisible();
    await categoria.getByRole("button", { name: "Rodada anterior" }).click();
    await expect(categoria.getByText("2ª rodada")).toBeVisible();
    await expect(categoria.getByText("Raia Futsal").first()).toBeVisible();

    await expect(categoria.getByRole("heading", { name: "Final", exact: true })).toBeVisible();
    await expect(page.getByText("Decidido nos pênaltis: 4 a 3")).toBeVisible();
  });

  test("a tabela rola dentro dela no celular, sem empurrar a página para o lado", async ({ page }) => {
    await page.goto("/resultados/copa-de-futsal-2026");
    const larguraPagina = await page.evaluate(() => document.documentElement.scrollWidth);
    const larguraTela = await page.evaluate(() => window.innerWidth);
    expect(larguraPagina).toBeLessThanOrEqual(larguraTela);
  });
});
