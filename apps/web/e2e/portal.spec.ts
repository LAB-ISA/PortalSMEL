import { expect, test } from "@playwright/test";

test.describe("portal", () => {
  test("home abre com a marca da Secretaria e o menu principal", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Secretaria de Esporte e Lazer de Saquarema, página inicial/ })).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
  });

  test("menu leva às seções do portal", async ({ page, isMobile }) => {
    test.skip(isMobile, "no celular o menu fica na gaveta");
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Principal" });
    for (const [rotulo, caminho, titulo] of [
      ["Eventos", "/eventos", "Eventos"],
      ["Projetos", "/projetos", "Projetos e escolinhas"],
      ["Calendário", "/calendario", /Calendário/],
      ["Notícias", "/noticias", "Notícias"],
    ] as const) {
      await nav.getByRole("link", { name: rotulo, exact: true }).click();
      await expect(page).toHaveURL(caminho);
      await expect(page.getByRole("heading", { level: 1, name: titulo })).toBeVisible();
    }
  });

  test("busca de notícias filtra e avisa quando não acha nada", async ({ page }) => {
    await page.goto("/noticias");
    const busca = page.getByLabel("Buscar notícias");
    await busca.fill("zzzz-sem-resultado");
    await expect(page.getByText("Nenhuma notícia com “zzzz-sem-resultado”.")).toBeVisible();
    await page.getByRole("button", { name: "Limpar busca" }).click();
    await expect(busca).toHaveValue("");
    await expect(page.locator('a[href^="/noticias/"]').first()).toBeVisible();
  });

  test("filtro de projetos por matrícula aberta e por texto", async ({ page }) => {
    await page.goto("/projetos");
    const cartoes = page.locator('a[href^="/projetos/"]');
    const total = await cartoes.count();
    expect(total).toBeGreaterThan(0);
    // exact: o cabeçalho tem o link "Buscar no site".
    await page.getByLabel("Buscar", { exact: true }).fill("zzzz");
    await expect(page.getByText("Nenhum projeto com esses filtros.")).toBeVisible();
    await page.getByRole("button", { name: "Limpar filtros" }).click();
    await expect(cartoes).toHaveCount(total);
    await page.getByLabel("Só com matrícula aberta").check();
    await expect(page.getByText(/projetos? encontrados?/)).toBeVisible();
  });

  test("foto pública só aceita nome gerado pela API", async ({ request }) => {
    expect((await request.get("/arquivos/publicos/..%2Fx.webp")).status()).toBe(404);
    expect((await request.get("/arquivos/publicos/qualquer.webp")).status()).toBe(404);
  });

  test("endereço que não existe mostra a página não encontrada", async ({ page }) => {
    await page.goto("/pagina-que-nao-existe");
    await expect(page.getByRole("heading", { level: 1, name: "Página não encontrada" })).toBeVisible();
    await page.getByRole("link", { name: "Voltar ao início" }).click();
    await expect(page).toHaveURL("/");
  });
});
