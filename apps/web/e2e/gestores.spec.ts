import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { API, codigoDoEmail } from "./contas";
import { SEM_SESSAO, SESSAO_ADMIN } from "./sessoes";

// A administração cadastra um gestor com senha provisória e dá a ele uma modalidade; o gestor entra, é obrigado a
// trocar a senha e depois só enxerga a modalidade dele. Grava no banco: só no computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

const EVENTO = "festival-de-verao-2027";
const MODALIDADE = "volei-de-praia";

/** Token da Carla da sessão que o projeto `setup` gravou (sem novo login: o login tem limite de tentativas). */
function tokenAdmin(): string {
  const sessao = JSON.parse(readFileSync(SESSAO_ADMIN, "utf8")) as { cookies: { name: string; value: string }[] };
  return sessao.cookies.find((c) => c.name === "sessao_admin")!.value;
}

async function semProblemasDeAcessibilidade(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}

let limpeza: (() => Promise<void>) | null = null;
test.afterEach(async () => {
  await limpeza?.();
  limpeza = null;
});

test("gestor novo: cadastro com senha provisória, modalidade atribuída, troca obrigatória e acesso só à modalidade dele", async ({ page, browser, request }) => {
  const sufixo = `${Date.now()}`.slice(-6);
  const gestor = { nome: `Gestor Vôlei ${sufixo}`, email: `gestor.${sufixo}@organizacao.exemplo`, nova: `MinhaSenha${sufixo}` };
  const headers = { Authorization: `Bearer ${tokenAdmin()}` };

  // Devolve a modalidade sem gestor e desativa o gestor (pela API, para não esconder o erro do teste).
  limpeza = async () => {
    const mods = (await (await request.get(`${API}/admin/modalidades?evento=${EVENTO}`, { headers })).json()) as { id: string; slug: string }[];
    const mod = mods.find((m) => m.slug === MODALIDADE)!;
    await request.patch(`${API}/admin/modalidades/${mod.id}`, { headers, data: { coordenadorId: null } });
    const gestores = (await (await request.get(`${API}/admin/gestores`, { headers })).json()) as { id: string; email: string }[];
    const g = gestores.find((x) => x.email === gestor.email);
    if (g) await request.patch(`${API}/admin/gestores/${g.id}`, { headers, data: { ativo: false } });
  };

  // 1. A administração cadastra o gestor, com a senha sorteada pela tela.
  await page.goto("/admin/gestores");
  await expect(page.getByRole("heading", { level: 1, name: "Gestores de modalidade" })).toBeVisible();
  await semProblemasDeAcessibilidade(page);
  const novo = page.getByRole("form", { name: "Novo gestor" });
  await novo.getByLabel("Nome").fill(gestor.nome);
  await novo.getByLabel("E-mail").fill(gestor.email);
  await novo.getByRole("button", { name: "Gerar senha" }).click();
  const provisoria = await novo.getByLabel("Senha provisória").inputValue();
  expect(provisoria.length).toBeGreaterThanOrEqual(8);
  await novo.getByRole("button", { name: "Cadastrar gestor" }).click();
  await expect(page.getByRole("status").filter({ hasText: provisoria })).toBeVisible();
  const item = page.getByRole("listitem").filter({ hasText: gestor.email });
  await expect(item.getByText("Aguardando o primeiro acesso")).toBeVisible();

  // 2. Dá a modalidade a ele.
  await page.goto(`/admin/eventos/${EVENTO}/modalidades/${MODALIDADE}`);
  const quem = page.getByRole("form", { name: "Quem cuida desta modalidade" });
  await quem.getByLabel("Gestor da modalidade").selectOption({ label: gestor.nome });
  await quem.getByRole("button", { name: "Salvar gestor" }).click();
  await expect(quem.getByRole("status")).toContainText("Gestor da modalidade salvo");
  await page.goto("/admin/gestores");
  await expect(page.getByRole("listitem").filter({ hasText: gestor.email })).toContainText("Vôlei de Praia");

  // 3. O gestor entra pelo login único e cai na troca de senha antes de qualquer tela do painel.
  const contexto = await browser.newContext({ storageState: SEM_SESSAO });
  const tela = await contexto.newPage();
  await tela.goto("/entrar");
  await tela.getByLabel("E-mail").fill(gestor.email);
  await tela.getByLabel("Senha", { exact: true }).fill(provisoria);
  await tela.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(tela).toHaveURL("/entrar/codigo");
  await tela.getByLabel("Código").fill(await codigoDoEmail(gestor.email));
  await tela.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(tela).toHaveURL("/admin/trocar-senha");
  await expect(tela.getByRole("heading", { level: 1, name: "Crie a sua senha" })).toBeVisible();
  await semProblemasDeAcessibilidade(tela);
  await tela.goto("/admin/documentos");
  await expect(tela).toHaveURL("/admin/trocar-senha");

  // Senha nova igual à confirmação errada: a tela avisa sem chamar a API.
  await tela.getByLabel("Senha atual").fill(provisoria);
  await tela.getByLabel("Senha nova", { exact: true }).fill(gestor.nova);
  await tela.getByLabel("Repita a senha nova").fill(`${gestor.nova}x`);
  await tela.getByRole("button", { name: "Salvar a senha nova" }).click();
  await expect(tela.getByText("As duas senhas não são iguais")).toBeVisible();
  await tela.getByLabel("Senha atual").fill(provisoria);
  await tela.getByLabel("Senha nova", { exact: true }).fill(gestor.nova);
  await tela.getByLabel("Repita a senha nova").fill(gestor.nova);
  await tela.getByRole("button", { name: "Salvar a senha nova" }).click();
  await expect(tela).toHaveURL(/\/admin\?senha=trocada$/);

  // 4. Já no painel: sem as telas da administração geral, e a API só mostra a modalidade dele.
  await expect(tela.getByRole("link", { name: "Gestores" })).toHaveCount(0);
  await tela.goto("/admin/gestores");
  await expect(tela).toHaveURL("/admin");
  const sessao = (await contexto.cookies()).find((c) => c.name === "sessao_admin")!.value;
  const dele = (await (await request.get(`${API}/admin/modalidades?evento=${EVENTO}`, { headers: { Authorization: `Bearer ${sessao}` } })).json()) as { slug: string }[];
  expect(dele.map((m) => m.slug)).toEqual([MODALIDADE]);
  await contexto.close();
});
