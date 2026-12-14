import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { API, codigoDoEmail, ipDeTeste } from "./contas";
import { SEM_SESSAO, SESSAO_ADMIN } from "./sessoes";

// Login do painel com o código do e-mail: código errado, código certo, aparelho lembrado e "sair de todos" pedindo o
// código de novo. Usa um gestor criado aqui (e não a Carla): "sair de todos" derrubaria a sessão que os outros testes
// usam. Grava no banco: só no computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});

/** Token da Carla da sessão que o projeto `setup` gravou. */
function tokenAdmin(): string {
  const sessao = JSON.parse(readFileSync(SESSAO_ADMIN, "utf8")) as { cookies: { name: string; value: string }[] };
  return sessao.cookies.find((c) => c.name === "sessao_admin")!.value;
}

/** Gestor novo com a senha já trocada (pela API, passando pelo código), para a tela não cair na troca obrigatória. */
async function gestorPronto(request: APIRequestContext, ip: string) {
  const sufixo = `${Date.now()}`.slice(-6);
  const gestor = { nome: `Gestor Código ${sufixo}`, email: `codigo.${sufixo}@organizacao.exemplo`, senha: `SenhaCodigo${sufixo}` };
  const provisoria = `Provisoria${sufixo}`;
  const criado = await request.post(`${API}/admin/gestores`, {
    headers: { Authorization: `Bearer ${tokenAdmin()}` },
    data: { nome: gestor.nome, email: gestor.email, senha: provisoria },
  });
  expect(criado.ok(), await criado.text()).toBe(true);

  const headers = { "X-Forwarded-For": ip };
  const login = await request.post(`${API}/auth/login`, { headers, data: { email: gestor.email, senha: provisoria } });
  const { desafio } = (await login.json()) as { desafio: string };
  const codigo = await codigoDoEmail(gestor.email);
  const confirmado = await request.post(`${API}/auth/login/codigo`, { headers, data: { desafio, codigo } });
  expect(confirmado.ok(), await confirmado.text()).toBe(true);
  const { accessToken } = (await confirmado.json()) as { accessToken: string };
  const troca = await request.patch(`${API}/admin/auth/senha`, {
    headers: { ...headers, Authorization: `Bearer ${accessToken}` },
    data: { senhaAtual: provisoria, novaSenha: gestor.senha },
  });
  expect(troca.ok(), await troca.text()).toBe(true);
  return gestor;
}

async function entrarComSenha(page: Page, email: string, senha: string) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(senha);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}

let gestorEmail: string | null = null;
test.afterEach(async ({ request }) => {
  if (!gestorEmail) return;
  const headers = { Authorization: `Bearer ${tokenAdmin()}` };
  const gestores = (await (await request.get(`${API}/admin/gestores`, { headers })).json()) as { id: string; email: string }[];
  const g = gestores.find((x) => x.email === gestorEmail);
  if (g) await request.patch(`${API}/admin/gestores/${g.id}`, { headers, data: { ativo: false } });
  gestorEmail = null;
});

test("painel pede o código do e-mail, lembra o aparelho e volta a pedir depois de sair de todos", async ({ browser, request }) => {
  // Cada execução "vem" de um IP: os limites de tentativa do login contam por IP.
  const ip = ipDeTeste();
  const gestor = await gestorPronto(request, ip);
  gestorEmail = gestor.email;

  const contexto = await browser.newContext({ storageState: SEM_SESSAO, extraHTTPHeaders: { "X-Forwarded-For": ip } });
  const page = await contexto.newPage();

  // 1. Navegador novo: depois da senha, a tela do código.
  await entrarComSenha(page, gestor.email, gestor.senha);
  await expect(page).toHaveURL("/entrar/codigo");
  await expect(page.getByText(/Digite o código que enviamos para co\*\*\*@organizacao\.exemplo/)).toBeVisible();
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

  // 2. Código errado: avisa e continua na tela.
  const certo = await codigoDoEmail(gestor.email);
  const errado = certo === "000000" ? "111111" : "000000";
  await page.getByLabel("Código").fill(errado);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByText("Código incorreto. Confira o e-mail e tente de novo.")).toBeVisible();
  await expect(page).toHaveURL("/entrar/codigo");

  // 3. Código certo (com espaço no meio, como vem copiado): entra no painel.
  await page.getByLabel("Código").fill(`${certo.slice(0, 3)} ${certo.slice(3)}`);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL("/admin");

  // 4. A sessão acaba (só o cookie da sessão sai), o aparelho continua lembrado: entra sem código.
  await contexto.clearCookies({ name: "sessao_admin" });
  await entrarComSenha(page, gestor.email, gestor.senha);
  await expect(page).toHaveURL("/admin");

  // 5. "Sair de todos os aparelhos" esquece este navegador também: o código volta.
  await page.locator('button[aria-controls="menu-usuario-painel"]').click();
  // Gestor troca a própria senha pelo painel (o admin geral, não).
  await expect(page.getByRole("link", { name: "Trocar senha" })).toBeVisible();
  await page.getByRole("button", { name: "Sair de todos os aparelhos" }).click();
  await expect(page).toHaveURL("/entrar");
  await entrarComSenha(page, gestor.email, gestor.senha);
  await expect(page).toHaveURL("/entrar/codigo");

  // 6. "Usar outra conta" desiste do código e volta para o login.
  await page.getByRole("button", { name: "Usar outra conta" }).click();
  await expect(page).toHaveURL("/entrar");
  await page.goto("/entrar/codigo");
  await expect(page).toHaveURL("/entrar");

  await contexto.close();
});
