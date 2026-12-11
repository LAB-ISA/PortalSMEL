import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { API, criarContaConfirmada, entrarComo, inscricaoComDocumentos, ipDeTeste } from "./contas";
import { SEM_SESSAO, SESSAO_ADMIN } from "./sessoes";

/** Token da Carla da sessão que o projeto `setup` gravou (sem novo login: o login tem limite de tentativas). */
function tokenAdmin(): string {
  const sessao = JSON.parse(readFileSync(SESSAO_ADMIN, "utf8")) as { cookies: { name: string; value: string }[] };
  return sessao.cookies.find((c) => c.name === "sessao_admin")!.value;
}


async function semProblemasDeAcessibilidade(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}

test.describe("política de privacidade", () => {
  test.use({ storageState: SEM_SESSAO });

  test("a página existe, é acessível e o rodapé leva até ela", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("contentinfo").getByRole("link", { name: "Política de privacidade" }).click();
    await expect(page).toHaveURL(/\/privacidade$/);
    await expect(page.getByRole("heading", { level: 1, name: "Política de privacidade" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Por quanto tempo guardamos" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Seus direitos" })).toBeVisible();
    await semProblemasDeAcessibilidade(page);
  });
});

// Cria uma conta nova, inscreve (com documentos), exclui a conta pela tela e confere que ela não entra mais. Grava no
// banco: só no computador. Usa o Bodysurf, que nenhum outro teste lê.
test("excluir a conta: pede a senha, cancela a inscrição, apaga os documentos e a pessoa sai", async ({ browser, request }, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
  const conta = await criarContaConfirmada(request, "Atleta Exclusão");
  await inscricaoComDocumentos(request, conta, "bodysurf", "bodysurf-masculino");
  const headers = { Authorization: `Bearer ${conta.token}` };
  const admin = { Authorization: `Bearer ${tokenAdmin()}` };
  const documentosDela = async () =>
    ((await (await request.get(`${API}/admin/documentos-pessoa`, { headers: admin })).json()) as { atleta: string }[]).filter((d) => d.atleta === conta.nome);
  expect((await documentosDela()).length).toBeGreaterThan(0);

  // Cada navegador do teste "vem" de um IP, para o limite de pedidos de exclusão não juntar testes diferentes.
  const contexto = await browser.newContext({ storageState: SEM_SESSAO, extraHTTPHeaders: { "X-Forwarded-For": ipDeTeste() } });
  await entrarComo(contexto, conta);
  const page = await contexto.newPage();
  await page.goto("/minha-conta/dados");

  const resumo = page.locator("summary", { hasText: "Excluir minha conta" });
  await resumo.click();
  await semProblemasDeAcessibilidade(page);

  // Sem a senha e sem a confirmação, nada é enviado.
  const botao = page.getByRole("button", { name: "Excluir minha conta", exact: true });
  await botao.click();
  await expect(page.getByText("Informe sua senha para confirmar.")).toBeVisible();
  await expect(page.getByText("Marque a caixa para confirmar que entendeu.")).toBeVisible();

  // Senha errada: avisa e continua logada.
  await page.getByLabel("Sua senha").fill("senha-errada");
  await page.getByLabel("Entendo que não dá para desfazer.").check();
  await botao.click();
  await expect(page.getByText("Senha incorreta.")).toBeVisible();
  await expect(page).toHaveURL(/\/minha-conta\/dados$/);

  // Senha certa: a conta é excluída e a pessoa vai para a despedida.
  await page.getByLabel("Sua senha").fill("segredo123");
  await page.getByLabel("Entendo que não dá para desfazer.").check();
  await botao.click();
  await expect(page).toHaveURL(/\/conta-excluida$/);
  await expect(page.getByRole("heading", { level: 1, name: "Sua conta foi excluída" })).toBeVisible();
  await semProblemasDeAcessibilidade(page);

  // A sessão acabou e o e-mail e o CPF ficaram livres para um cadastro novo.
  await page.goto("/minha-conta");
  await expect(page).toHaveURL(/\/entrar/);
  expect((await request.get(`${API}/users/me`, { headers })).status()).toBe(401);
  const login = await request.post(`${API}/auth/login`, { data: { email: conta.email, senha: "segredo123" }, headers: { "X-Forwarded-For": ipDeTeste() } });
  expect(login.status()).toBe(401);
  const novo = await request.post(`${API}/users/cadastro`, {
    headers: { "X-Forwarded-For": ipDeTeste() },
    data: { nomeCompleto: "Atleta Voltou", email: conta.email, cpf: conta.cpf, dataNascimento: "1995-04-10", senha: "segredo123", aceiteTermos: true },
  });
  expect(novo.ok(), await novo.text()).toBe(true);
  // Os documentos foram apagados (o nome também deixou de existir nas telas da organização).
  expect(await documentosDela()).toEqual([]);
  await contexto.close();
});
