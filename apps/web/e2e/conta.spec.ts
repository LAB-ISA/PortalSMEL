import { expect, test } from "@playwright/test";
import { gerarCpf, MARINA, SEM_SESSAO, SESSAO_USUARIO } from "./sessoes";

test.describe("acesso sem sessão", () => {
  test.use({ storageState: SEM_SESSAO });

  test("sem sessão, /minha-conta manda para /entrar com volta", async ({ page }) => {
    await page.goto("/minha-conta/documentos");
    await expect(page).toHaveURL("/entrar?volta=%2Fminha-conta%2Fdocumentos");
  });

  test("login leva de volta à página pedida", async ({ page }) => {
    await page.goto("/minha-conta/dados");
    await page.getByLabel("E-mail").fill(MARINA.email);
    await page.getByLabel("Senha", { exact: true }).fill(MARINA.senha);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL("/minha-conta/dados");
    await expect(page.getByRole("heading", { level: 1, name: "Meus dados" })).toBeVisible();
  });

  // Login próprio: o "Sair" encerra o token na API, e a sessão gravada no setup é a mesma dos outros testes.
  test("sair encerra a sessão, e o token antigo deixa de valer", async ({ page, context }) => {
    await page.goto("/minha-conta");
    await page.getByLabel("E-mail").fill(MARINA.email);
    await page.getByLabel("Senha", { exact: true }).fill(MARINA.senha);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL("/minha-conta");
    const sessao = (await context.cookies()).find((c) => c.name === "sessao");
    expect(sessao).toBeDefined();

    await page.getByRole("navigation", { name: "Seções da conta" }).getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL("/");
    await page.goto("/minha-conta");
    await expect(page).toHaveURL(/\/entrar\?volta=/);

    // Quem tivesse copiado o cookie não entra mais: a API recusa o token.
    await context.addCookies([sessao!]);
    await page.goto("/minha-conta");
    await expect(page).toHaveURL(/\/entrar/);
  });

  test("login com senha errada mostra o erro da API", async ({ page }) => {
    await page.goto("/entrar");
    await page.getByLabel("E-mail").fill(MARINA.email);
    await page.getByLabel("Senha", { exact: true }).fill("senhaErrada1");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page.locator("p[role=alert]")).toBeVisible();
    await expect(page).toHaveURL("/entrar");
  });

  test('criar conta exige termos, abre modal, aplica máscaras e mostra "Confira seu e-mail"', async ({ page }) => {
    const email = `e2e.${Date.now()}.${Math.floor(Math.random() * 1e6)}@email.com`;
    await page.goto("/entrar?aba=criar");
    await expect(page.getByRole("heading", { level: 1, name: "Criar conta" })).toBeVisible();

    await page.getByLabel("Nome completo").fill("Pessoa de Teste");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("CPF").fill(gerarCpf());
    await page.getByLabel("Data de nascimento").fill("28012005");
    await expect(page.getByLabel("Data de nascimento")).toHaveValue("28/01/2005");
    await page.getByLabel("Senha", { exact: true }).fill("senhaForte1");

    await page.getByRole("button", { name: "termos de uso" }).click();
    const dialogo = page.getByRole("dialog");
    await expect(dialogo).toBeVisible();
    await expect(dialogo.getByRole("heading", { name: "Termos de uso" })).toBeVisible();
    await dialogo.getByRole("tab", { name: "Política de privacidade" }).click();
    await expect(dialogo.getByRole("heading", { name: "Política de privacidade" })).toBeVisible();
    await dialogo.getByRole("button", { name: "Entendi e fechar" }).click();
    await expect(dialogo).toBeHidden();
    await expect(page.getByLabel("Nome completo")).toHaveValue("Pessoa de Teste");

    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect(page.getByText("Aceite os termos para continuar.")).toBeVisible();

    await page.getByLabel("Senha", { exact: true }).fill("senhaForte1");
    await page.getByLabel(/Li e aceito os/).check();
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect(page.getByRole("heading", { name: "Confira seu e-mail" })).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
  });
});

test.describe("minha conta", () => {
  test.use({ storageState: SESSAO_USUARIO });

  test("já logada, acessar /entrar redireciona para /minha-conta", async ({ page }) => {
    await page.goto("/entrar");
    await expect(page).toHaveURL("/minha-conta");
  });

  test("menu da conta abre os atalhos e fecha com Esc", async ({ page }) => {
    await page.goto("/eventos");
    const botao = page.getByRole("button", { name: /Marina/ });
    await botao.click();
    await expect(botao).toHaveAttribute("aria-expanded", "true");
    const menu = page.getByRole("navigation", { name: "Atalhos da conta" });
    await expect(menu.getByRole("link", { name: "Meus dados" })).toBeVisible();
    await expect(menu.getByRole("button", { name: "Sair" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(botao).toBeFocused();

    await botao.click();
    await page.getByRole("navigation", { name: "Atalhos da conta" }).getByRole("link", { name: "Visão geral" }).click();
    await expect(page).toHaveURL("/minha-conta");
  });

  test("visão geral resume os dados da Marina; o CPF mascarado fica em Meus dados", async ({ page }) => {
    await page.goto("/minha-conta");
    const dados = page.getByRole("navigation", { name: "Atalhos da visão geral" }).getByRole("link", { name: /Meus dados/ });
    await expect(dados).toContainText("Marina Costa");
    await expect(dados).toContainText("marina.costa@email.com");
    await expect(page.getByText("529.982.247-25")).toHaveCount(0);
    await dados.click();
    await expect(page).toHaveURL("/minha-conta/dados");
    await expect(page.getByText("529.***.***-25")).toBeVisible();
    await expect(page.getByText("529.982.247-25")).toHaveCount(0);
    await expect(page.getByText("52998224725")).toHaveCount(0);
  });

  test("sino reúne as notificações e leva à central", async ({ page }) => {
    await page.goto("/minha-conta");
    const sino = page.getByRole("button", { name: /^Notificações/ });
    await sino.click();
    await expect(sino).toHaveAttribute("aria-expanded", "true");
    const painel = page.getByRole("dialog", { name: "Notificações" });
    await expect(painel).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(painel).toBeHidden();
    await expect(sino).toBeFocused();
    await sino.click();
    await painel.getByRole("link", { name: "Ver todas as notificações" }).click();
    await expect(page).toHaveURL("/minha-conta/notificacoes");
    await expect(page.getByRole("heading", { level: 1, name: "Notificações" })).toBeVisible();
  });

  test("abas levam às seções e marcam a atual", async ({ page }) => {
    await page.goto("/minha-conta");
    const abas = page.getByRole("navigation", { name: "Seções da conta" });
    await abas.getByRole("link", { name: "Minhas inscrições" }).click();
    await expect(page).toHaveURL("/minha-conta/inscricoes");
    await expect(page.getByRole("heading", { level: 1, name: "Minhas inscrições" })).toBeVisible();
    await expect(abas.getByRole("link", { name: "Minhas inscrições" })).toHaveAttribute("aria-current", "page");
    await abas.getByRole("link", { name: "Dependentes" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Dependentes" })).toBeVisible();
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

    // Volta ao nome original: outros testes conferem "Marina Costa".
    await page.getByLabel("Nome completo").fill("Marina Costa");
    await telefone.fill("(22) 99876-5432");
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByText("Dados atualizados.")).toBeVisible();
  });

  test("dependentes: adiciona, edita e remove", async ({ page }) => {
    const sobrenome = `Teste${Date.now().toString(36)}`;
    const nome = `Lia ${sobrenome}`;
    await page.goto("/minha-conta/dependentes");
    await expect(page.getByText("Theo Costa")).toBeVisible();

    await page.getByRole("button", { name: "Adicionar dependente" }).click();
    await page.getByLabel("Nome completo").fill(nome);
    await page.getByLabel("CPF").fill(gerarCpf());
    await page.getByLabel("Data de nascimento").fill("01/08/2018");
    await page.getByRole("button", { name: "Cadastrar dependente" }).click();
    await expect(page.getByText("Dependente cadastrado.")).toBeVisible();
    await expect(page.getByText(nome)).toBeVisible();

    await page.getByRole("button", { name: `Editar ${nome}` }).click();
    await page.getByLabel("Nome completo").fill(`${nome} Silva`);
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByText("Dependente atualizado.")).toBeVisible();

    await page.getByRole("button", { name: `Remover ${nome} Silva` }).click();
    const dialogo = page.getByRole("dialog");
    await expect(dialogo).toContainText("Os documentos enviados para essa pessoa também serão apagados.");
    await dialogo.getByRole("button", { name: "Remover" }).click();
    await expect(page.getByText("Dependente removido.")).toBeVisible();
    await expect(page.getByText(`${nome} Silva`)).toHaveCount(0);
  });

  for (const caminho of ["/minha-conta", "/minha-conta/inscricoes", "/minha-conta/documentos", "/minha-conta/dependentes", "/minha-conta/dados"]) {
    test(`${caminho} não fica mais larga que a tela`, async ({ page }) => {
      await page.goto(caminho);
      const larguras = await page.evaluate(() => ({ pagina: document.documentElement.scrollWidth, tela: window.innerWidth }));
      expect(larguras.pagina).toBeLessThanOrEqual(larguras.tela);
    });
  }
});
