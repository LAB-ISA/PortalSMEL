import path from "node:path";
import { expect, test } from "@playwright/test";
import { codigoDoEmail } from "./contas";
import { CARLA, SEM_SESSAO, SESSAO_ADMIN } from "./sessoes";

test.describe("login único do painel", () => {
  test.use({ storageState: SEM_SESSAO });

  test("sem sessão, o painel manda para /entrar com volta", async ({ page }) => {
    await page.goto("/admin/fotos");
    await expect(page).toHaveURL("/entrar?volta=%2Fadmin%2Ffotos");
  });

  test("rota antiga /admin/login redireciona para /entrar e não existe link da área administrativa", async ({ page }) => {
    await page.goto("/admin/login");
    await expect(page).toHaveURL("/entrar");
    await expect(page.getByRole("link", { name: /área administrativa/i })).toHaveCount(0);
  });

  test("login com senha errada e e-mail inexistente mostram a mesma mensagem genérica", async ({ page }) => {
    await page.goto("/entrar");
    await page.getByLabel("E-mail").fill(CARLA.email);
    await page.getByLabel("Senha", { exact: true }).fill("senhaErrada1");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    const erroAdmin = await page.locator("p[role=alert]").textContent();

    await page.getByLabel("E-mail").fill("nao.existe@email.com");
    await page.getByLabel("Senha", { exact: true }).fill("senhaErrada1");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page.locator("p[role=alert]")).toHaveText(erroAdmin ?? "");
    await expect(page).toHaveURL("/entrar");
  });

  test("login certo da Carla pela tela única abre o painel com o nome dela", async ({ page }) => {
    await page.goto("/entrar");
    await page.getByLabel("E-mail").fill(CARLA.email);
    await page.getByLabel("Senha", { exact: true }).fill(CARLA.senha);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL("/entrar/codigo");
    await page.getByLabel("Código").fill(await codigoDoEmail(CARLA.email));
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
  // Estes testes gravam no banco do e2e (que não é zerado) e desfazem o que fizeram. Rodam só no computador para os
  // dois projetos não mexerem no mesmo dado ao mesmo tempo.
  test.skip(({ isMobile }) => isMobile, "grava no banco: roda só no computador");

  test("admin geral não troca a senha pelo painel: sem atalho no menu e a tela volta para /admin", async ({ page }) => {
    await page.goto("/admin");
    await page.locator('button[aria-controls="menu-usuario-painel"]').click();
    const menu = page.getByRole("navigation", { name: "Sua conta no painel" });
    await expect(menu.getByRole("link", { name: "Ver site do participante" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Trocar senha" })).toHaveCount(0);
    await page.goto("/admin/trocar-senha");
    await expect(page).toHaveURL("/admin");
  });

  test("já logada como organização, acessar /entrar redireciona para /admin", async ({ page }) => {
    await page.goto("/entrar");
    await expect(page).toHaveURL("/admin");
  });

  test("cabeçalho do site reconhece sessão da organização com atalho para o painel", async ({ page }) => {
    await page.goto("/eventos");
    const botaoConta = page.getByRole("button", { name: /Carla/ });
    await expect(botaoConta).toBeVisible();
    await botaoConta.click();
    const menu = page.getByRole("navigation", { name: "Atalhos da conta" });
    await expect(menu.getByRole("link", { name: "Painel da organização" })).toHaveAttribute("href", "/admin");
    await expect(menu.getByRole("button", { name: "Sair" })).toBeVisible();
  });

  test("fotos do site: recusa arquivo inválido, troca a foto de uma página e volta à padrão", async ({ page }) => {
    await page.goto("/admin/fotos");
    await expect(page.getByRole("heading", { level: 1, name: "Fotos do site" })).toBeVisible();
    await page.getByRole("button", { name: "Páginas" }).click();

    const cartao = page.locator("li").filter({ has: page.getByRole("heading", { level: 2, name: "Calendário" }) });
    // Sobra de uma execução que parou no meio: volta à padrão antes de começar.
    const voltar = cartao.getByRole("button", { name: "Voltar à foto padrão" });
    if (await voltar.isVisible()) await voltar.click();
    await expect(cartao.getByText("Foto padrão", { exact: true })).toBeVisible();
    await cartao.getByRole("button", { name: "Trocar foto" }).click();

    const arquivo = cartao.getByLabel(/Foto \(JPG, PNG ou WebP/);
    await arquivo.setInputFiles({ name: "regulamento.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
    await expect(cartao.getByText("Envie uma foto em JPG, PNG ou WebP.")).toBeVisible();

    await arquivo.setInputFiles(path.join(__dirname, "../public/marca/ondas.png"));
    await expect(cartao.getByRole("img", { name: "Prévia da foto escolhida" })).toBeVisible();

    await cartao.getByRole("button", { name: "Enviar foto" }).click();
    await expect(cartao.getByText("Descreva a foto para quem usa leitor de tela.")).toBeVisible();

    await cartao.getByLabel("Descrição da foto").fill("Ondas do mar de Saquarema");
    await cartao.getByRole("button", { name: "Enviar foto" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Calendário: Foto trocada." })).toBeVisible();
    await expect(cartao.getByText("Foto padrão", { exact: true })).toHaveCount(0);

    // O calendário passa a usar a foto enviada (servida pelo próprio site).
    await page.goto("/calendario");
    await expect(page.locator('img[src*="arquivos%2Fpublicos"], img[src*="/arquivos/publicos/"]').first()).toBeAttached();

    await page.goto("/admin/fotos");
    await page.getByRole("button", { name: "Páginas" }).click();
    await cartao.getByRole("button", { name: "Voltar à foto padrão" }).click();
    await expect(cartao.getByText("Foto padrão", { exact: true })).toBeVisible();
  });

  test("dados do evento: a foto de capa pode ser trocada ali mesmo", async ({ page }) => {
    await page.goto("/admin/eventos/copa-de-futsal-2026/dados");
    const capa = page.getByRole("region", { name: "Foto de capa" });
    await expect(capa.getByRole("link", { name: /Ver no site/ })).toHaveAttribute("href", "/eventos/copa-de-futsal-2026");
    await capa.getByRole("button", { name: "Trocar foto" }).click();

    const arquivo = capa.getByLabel(/Foto \(JPG, PNG ou WebP/);
    await arquivo.setInputFiles({ name: "regulamento.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
    await expect(capa.getByText("Envie uma foto em JPG, PNG ou WebP.")).toBeVisible();
    // Trocar de verdade não tem volta para evento; o envio é o mesmo da tela de fotos, testado acima.
    await capa.getByRole("button", { name: "Cancelar" }).click();
    await expect(capa.getByRole("button", { name: "Trocar foto" })).toBeVisible();
  });

  test("resultados: lança placar, vê a tabela recalculada, confere erros e publica", async ({ page }) => {
    await page.goto("/admin/eventos/copa-de-futsal-2026/resultados");
    await expect(page.getByRole("heading", { level: 1, name: "Resultados" })).toBeVisible();

    const grupoA = page.getByRole("region", { name: "Grupo A", exact: true });
    const jogo1 = grupoA.getByRole("group", { name: "Jogo 1" });
    const linhaBacaxa = grupoA.getByRole("table").getByRole("row").filter({ hasText: "Bacaxá FC" });
    await expect(linhaBacaxa.getByRole("cell").first()).toHaveText("7");

    // Bacaxá 4 x 1 Raia vira 0 x 1: o Bacaxá perde 3 pontos na prévia.
    await jogo1.getByLabel("Gols do mandante").fill("0");
    await expect(linhaBacaxa.getByRole("cell").first()).toHaveText("4");

    // Mesma equipe dos dois lados: não salva e explica o porquê.
    await jogo1.getByLabel("Visitante", { exact: true }).selectOption("Bacaxá FC");
    await page.getByRole("button", { name: "Publicar no site" }).first().click();
    await expect(page.getByRole("alert").filter({ hasText: "Corrija antes de salvar" })).toContainText("Grupo A, jogo 1: o mandante e o visitante precisam ser equipes diferentes.");

    // Volta ao placar do seed e publica: o site continua igual para os outros testes.
    await jogo1.getByLabel("Visitante", { exact: true }).selectOption("Raia Futsal");
    await jogo1.getByLabel("Gols do mandante").fill("4");
    await expect(linhaBacaxa.getByRole("cell").first()).toHaveText("7");
    await page.getByRole("button", { name: "Publicar no site" }).first().click();
    await expect(page.getByRole("alert").filter({ hasText: "Corrija antes de salvar" })).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "Resultado publicado no site." })).toBeVisible();
    const categorias = page.getByRole("group", { name: "Categorias de Futsal" });
    await expect(categorias.getByRole("button", { name: /Adulto Masculino/ })).toContainText("No site");

    await categorias.getByRole("button", { name: /Sub-17/ }).click();
    await expect(page.getByRole("region", { name: "Grupo único", exact: true })).toBeVisible();
  });

  test("redes sociais: recusa outro site, salva o Instagram, o site mostra e some ao apagar", async ({ page }) => {
    await page.goto("/admin/redes");
    const campo = page.getByLabel("Instagram da Secretaria");
    await campo.fill("https://facebook.com/esporte");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Use o perfil do Instagram (ex.: @esporte.saquarema) ou o link instagram.com/…")).toBeVisible();

    await campo.fill("instagram.com/esporte.saquarema/");
    await expect(page.getByRole("link", { name: /@esporte\.saquarema/ })).toHaveAttribute("href", "https://www.instagram.com/esporte.saquarema/");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Instagram @esporte.saquarema salvo." })).toBeVisible();

    await page.goto("/resultados/copa-de-futsal-2026");
    const secao = page.getByRole("region", { name: "Acompanhe o evento" });
    await expect(secao.getByRole("link", { name: /Instagram/ })).toHaveAttribute("href", /^https:\/\/www\.instagram\.com\//);

    // Vazio: o site deixa de mostrar Instagram.
    await page.goto("/admin/redes");
    await page.getByLabel("Instagram da Secretaria").fill("");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Instagram removido." })).toBeVisible();
    await page.goto("/resultados/copa-de-futsal-2026");
    await expect(page.getByRole("region", { name: "Acompanhe o evento" }).getByRole("link", { name: /Instagram/ })).toHaveCount(0);
  });

  test("notícias: cria publicada, aparece no site e é removida", async ({ page }) => {
    const titulo = `Notícia de teste ${Date.now()}`;
    await page.goto("/admin/noticias/nova");
    await page.getByLabel("Título").fill(titulo);
    await page.getByLabel("Data").fill("2026-12-08");
    await page.getByLabel("Resumo").fill("Resumo da notícia de teste.");
    await page.getByLabel("Texto").fill("Primeiro parágrafo da notícia de teste.\n\nSegundo parágrafo.");
    await page.getByLabel(/Publicada/).check();
    await page.getByRole("button", { name: "Criar notícia" }).click();
    await expect(page).toHaveURL("/admin/noticias");
    await expect(page.getByRole("link", { name: new RegExp(titulo) })).toContainText("Publicada");

    await page.goto("/noticias");
    await expect(page.getByText(titulo)).toBeVisible();

    await page.goto("/admin/noticias");
    await page.getByRole("link", { name: new RegExp(titulo) }).click();
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Remover notícia" }).click();
    await expect(page).toHaveURL("/admin/noticias");
    await expect(page.getByRole("link", { name: new RegExp(titulo) })).toHaveCount(0);
  });

  test("painel do festival carrega telas operacionais da API real e exporta CSV", async ({ page }) => {
    for (const rota of [
      "/admin/documentos",
      "/admin/eventos/festival-de-verao-2027",
      "/admin/eventos/festival-de-verao-2027/inscricoes",
      "/admin/eventos/festival-de-verao-2027/documentos",
      "/admin/eventos/festival-de-verao-2027/lista-de-espera",
    ]) {
      await page.goto(rota);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }

    await page.goto("/admin/eventos/festival-de-verao-2027/relatorios");
    await expect(page.getByRole("heading", { level: 1, name: "Relatórios" })).toBeVisible();
    const linkCsv = page.getByRole("link", { name: "Baixar CSV" });
    await expect(linkCsv).toBeVisible();
    const href = await linkCsv.getAttribute("href");
    expect(href).toMatch(/^\/admin\/arquivos\/exportar\/.+$/);
    const resp = await page.request.get(href!);
    expect(resp.status()).toBe(200);
    expect(resp.headers()["content-type"]).toContain("text/csv");
    const csv = await resp.text();
    expect(csv).toContain("Atleta");
    expect(csv).toContain("CPF");
  });
});
