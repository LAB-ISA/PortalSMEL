import path from "node:path";
import { expect, test } from "@playwright/test";
import { CARLA, SEM_SESSAO, SESSAO_ADMIN } from "./sessoes";

test.describe("login do painel", () => {
  test.use({ storageState: SEM_SESSAO });

  test("sem sessão, o painel manda para o login", async ({ page }) => {
    await page.goto("/admin/fotos");
    await expect(page).toHaveURL("/admin/login");
  });

  test("login do painel com senha errada mostra o erro", async ({ page }) => {
    await page.goto("/admin/login");
    await expect(page.getByRole("img", { name: /Secretaria Municipal de Esporte e Lazer/ })).toBeVisible();
    await page.getByLabel("E-mail").fill(CARLA.email);
    await page.getByLabel("Senha", { exact: true }).fill("senhaErrada1");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page.locator("p[role=alert]")).toBeVisible();
    await expect(page).toHaveURL("/admin/login");
  });

  test("login certo abre o painel com o nome da Carla", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("E-mail").fill(CARLA.email);
    await page.getByLabel("Senha", { exact: true }).fill(CARLA.senha);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL("/admin");
    const abrirMenu = page.getByRole("button", { name: "Abrir menu" });
    if (await abrirMenu.isVisible()) await abrirMenu.click();
    await expect(page.getByText(CARLA.nome).filter({ visible: true })).toBeVisible();
    await expect(page.getByText("Coordenação geral").filter({ visible: true })).toBeVisible();
  });
});

test.describe("painel da organização", () => {
  test.use({ storageState: SESSAO_ADMIN });

  test("fotos do site: recusa arquivo inválido e aceita foto com descrição", async ({ page }) => {
    await page.goto("/admin/fotos");
    await expect(page.getByRole("heading", { level: 1, name: "Fotos do site" })).toBeVisible();

    const cartao = page.locator("li").filter({ has: page.getByRole("heading", { level: 2 }) }).first();
    await cartao.getByRole("button", { name: "Trocar foto" }).click();

    const arquivo = cartao.getByLabel(/Foto \(JPG, PNG ou WebP/);
    await arquivo.setInputFiles({ name: "regulamento.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
    await expect(cartao.getByText("Envie uma foto em JPG, PNG ou WebP.")).toBeVisible();

    await arquivo.setInputFiles(path.join(__dirname, "../public/marca/ondas.png"));
    await expect(cartao.getByRole("img", { name: "Prévia da foto escolhida" })).toBeVisible();

    await cartao.getByRole("button", { name: "Usar esta foto" }).click();
    await expect(cartao.getByText("Descreva a foto para quem usa leitor de tela.")).toBeVisible();

    await cartao.getByLabel("Descrição da foto").fill("Ondas do mar de Saquarema");
    await cartao.getByRole("button", { name: "Usar esta foto" }).click();
    await expect(cartao.getByText("Pronta para enviar")).toBeVisible();
    await expect(page.getByText("1 foto pronta para enviar")).toBeVisible();

    await cartao.getByRole("button", { name: "Desfazer" }).click();
    await expect(page.getByText("Nenhuma foto trocada ainda")).toBeVisible();
  });

  test("resultados: lança placar, vê a tabela recalculada, confere erros e salva", async ({ page }) => {
    await page.goto("/admin/resultados");
    await page.getByRole("link", { name: /Lançar resultados de Copa Saquarema de Futsal 2026/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: /Copa Saquarema de Futsal 2026/ })).toBeVisible();

    const grupoA = page.getByRole("region", { name: "Grupo A", exact: true });
    const jogo1 = grupoA.getByRole("group", { name: "Jogo 1" });
    const linhaBacaxa = grupoA.getByRole("table").getByRole("row").filter({ hasText: "Bacaxá FC" });
    await expect(linhaBacaxa.getByRole("cell").first()).toHaveText("7");

    // Bacaxá 4 x 1 Raia vira 0 x 1: o Bacaxá perde 3 pontos na prévia.
    await jogo1.getByLabel("Gols do mandante").fill("0");
    await expect(linhaBacaxa.getByRole("cell").first()).toHaveText("4");

    // Mesma equipe dos dois lados: não salva e explica o porquê.
    await jogo1.getByLabel("Visitante", { exact: true }).selectOption("Bacaxá FC");
    await page.getByRole("button", { name: "Salvar resultado" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Corrija antes de salvar" })).toContainText("Grupo A, jogo 1: o mandante e o visitante precisam ser equipes diferentes.");

    await jogo1.getByLabel("Visitante", { exact: true }).selectOption("Raia Futsal");
    await page.getByRole("button", { name: "Salvar resultado" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Corrija antes de salvar" })).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "pronto para publicar" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Futsal, Adulto Masculino/ })).toContainText("Pronto para publicar");

    await page.getByRole("button", { name: /Futsal, Sub-17/ }).click();
    await expect(page.getByRole("region", { name: "Grupo único", exact: true })).toBeVisible();
  });

  test("redes sociais: aceita o @ ou o link do Instagram e recusa outro site", async ({ page }) => {
    await page.goto("/admin/redes");
    const campo = page.getByLabel("Instagram da Secretaria");
    await campo.fill("https://facebook.com/esporte");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Use o perfil do Instagram (ex.: @esporte.saquarema) ou o link instagram.com/…")).toBeVisible();

    await campo.fill("instagram.com/esporte.saquarema/");
    await expect(page.getByRole("link", { name: /@esporte\.saquarema/ })).toHaveAttribute("href", "https://www.instagram.com/esporte.saquarema/");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Instagram @esporte.saquarema pronto para publicar." })).toBeVisible();
  });
});
