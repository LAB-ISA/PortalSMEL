import { expect, test } from "@playwright/test";

test.describe("minha conta", () => {
  test("menu da conta abre os atalhos e fecha com Esc", async ({ page }) => {
    await page.goto("/eventos");
    const botao = page.getByRole("button", { name: /Marina/ });
    await botao.click();
    await expect(botao).toHaveAttribute("aria-expanded", "true");
    const menu = page.getByRole("navigation", { name: "Atalhos da conta" });
    await expect(menu.getByRole("link", { name: "Meus dados" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Sair" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(botao).toBeFocused();

    await botao.click();
    await page.getByRole("navigation", { name: "Atalhos da conta" }).getByRole("link", { name: "Visão geral" }).click();
    await expect(page).toHaveURL("/minha-conta");
  });

  test("visão geral mostra os dados da pessoa, com CPF mascarado", async ({ page }) => {
    await page.goto("/minha-conta");
    const dados = page.getByRole("region", { name: "Seus dados" });
    await expect(dados.getByText("Marina Costa")).toBeVisible();
    await expect(dados.getByText("marina.costa@email.com")).toBeVisible();
    await expect(dados.getByText("123.***.***-00")).toBeVisible();
    await expect(page.getByText("123.456.789-00")).toHaveCount(0);
  });

  test("abas levam às seções e marcam a atual", async ({ page }) => {
    await page.goto("/minha-conta");
    const abas = page.getByRole("navigation", { name: "Seções da conta" });
    await abas.getByRole("link", { name: "Minhas inscrições" }).click();
    await expect(page).toHaveURL("/minha-conta/inscricoes");
    await expect(page.getByRole("heading", { level: 1, name: "Minhas inscrições" })).toBeVisible();
    await expect(abas.getByRole("link", { name: "Minhas inscrições" })).toHaveAttribute("aria-current", "page");
    await abas.getByRole("link", { name: "Meus documentos" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Meus documentos" })).toBeVisible();
  });

  test("meus dados: mostra erro e depois salva", async ({ page }) => {
    await page.goto("/minha-conta/dados");
    const telefone = page.getByLabel("Telefone (com DDD)");
    await telefone.fill("9999");
    await page.getByLabel("Nome completo").fill("Marina");
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByText("Informe nome e sobrenome.")).toBeVisible();
    await expect(page.getByText("Informe o telefone com DDD.")).toBeVisible();
    await expect(page.getByLabel("Nome completo")).toBeFocused();

    await page.getByLabel("Nome completo").fill("Marina Costa Lima");
    await telefone.fill("(22) 99999-0000");
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByText("Dados atualizados.")).toBeVisible();
  });

  for (const caminho of ["/minha-conta", "/minha-conta/inscricoes", "/minha-conta/documentos", "/minha-conta/dados"]) {
    test(`${caminho} não fica mais larga que a tela`, async ({ page }) => {
      await page.goto(caminho);
      const larguras = await page.evaluate(() => ({ pagina: document.documentElement.scrollWidth, tela: window.innerWidth }));
      expect(larguras.pagina).toBeLessThanOrEqual(larguras.tela);
    });
  }
});
