import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { API, cancelarTudo, categoriaDoFestival, criarContaConfirmada, entrarComo, linkDoEmail } from "./contas";
import { SESSAO_ADMIN } from "./sessoes";

// A organização cria um tipo de documento novo e passa a pedir numa modalidade que já tem inscrito: o painel avisa
// antes de salvar, o atleta recebe e-mail e a inscrição dele passa a pedir o documento. Grava no banco: só no computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

const MODALIDADE = "futmesa";
const CATEGORIA = "futmesa-individual-masculino";
const EDICAO = `/admin/eventos/festival-de-verao-2027/modalidades/${MODALIDADE}`;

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

test("documento novo numa modalidade com inscritos: avisa antes, salva, manda e-mail e a inscrição passa a pedir", async ({ page, browser, request }) => {
  const atleta = await criarContaConfirmada(request, "Atleta Futmesa");
  const categoria = await categoriaDoFestival(request, MODALIDADE, CATEGORIA);
  const criada = await request.post(`${API}/inscricoes`, {
    headers: { Authorization: `Bearer ${atleta.token}` },
    data: { categoriaId: categoria, responsavelCompete: true, camiseta: "M", aceiteRegulamento: true, aceiteTermo: true, aceiteImagem: false, integrantes: [] },
  });
  expect(criada.ok(), await criada.text()).toBe(true);
  const { id: inscricaoId } = (await criada.json()) as { id: string };
  const nomeDoc = `Carteira da federação ${Date.now()}`;
  const documentosAntes = ["identidade", "atestado-medico", "termo-responsabilidade"];

  // Devolve a modalidade como estava e desativa o tipo (pela API, para não esconder o erro do teste).
  limpeza = async () => {
    const headers = { Authorization: `Bearer ${tokenAdmin()}` };
    const mods = (await (await request.get(`${API}/admin/modalidades?evento=festival-de-verao-2027`, { headers })).json()) as { id: string; slug: string }[];
    const mod = mods.find((m) => m.slug === MODALIDADE)!;
    await request.patch(`${API}/admin/modalidades/${mod.id}`, { headers, data: { documentos: documentosAntes } });
    const tipos = (await (await request.get(`${API}/admin/tipos-documento`, { headers })).json()) as { id: string; nome: string }[];
    const tipo = tipos.find((t) => t.nome === nomeDoc);
    if (tipo) await request.patch(`${API}/admin/tipos-documento/${tipo.id}`, { headers, data: { ativo: false } });
    await cancelarTudo(request, atleta);
  };

  // 1. A administração geral cadastra o tipo de documento.
  await page.goto("/admin/tipos-documento");
  await expect(page.getByRole("heading", { level: 1, name: "Tipos de documento" })).toBeVisible();
  await semProblemasDeAcessibilidade(page);
  // O formulário fica recolhido: abre pelo resumo "Novo tipo de documento".
  await page.locator("summary", { hasText: "Novo tipo de documento" }).click();
  const novo = page.getByRole("form", { name: "Novo tipo de documento" });
  await novo.getByLabel("Nome", { exact: true }).fill(nomeDoc);
  await novo.getByLabel(/Vale para todas as inscrições/).check();
  await novo.getByRole("button", { name: "Cadastrar documento" }).click();
  await expect(novo.getByText(`"${nomeDoc}" cadastrado`)).toBeVisible();

  // 2. Marca na modalidade: o painel avisa quantas inscrições mudam e não salva sem confirmar.
  await page.goto(EDICAO);
  await page.getByLabel(nomeDoc).check();
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  const aviso = page.getByRole("alert").filter({ hasText: "Esta mudança pede" });
  await expect(aviso).toContainText(nomeDoc);
  await expect(aviso).toContainText(/a \d+ inscriç/);
  await semProblemasDeAcessibilidade(page);
  await page.getByRole("button", { name: "Salvar e avisar os inscritos" }).click();
  await expect(page.getByText("Avisamos por e-mail quem precisa enviar o documento novo.")).toBeVisible();

  // 3. O atleta recebe o e-mail e a inscrição dele pede o documento novo.
  const link = await linkDoEmail(atleta.email, new RegExp(`/minha-conta/inscricoes/${inscricaoId}`));
  const contexto = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  await entrarComo(contexto, atleta);
  const pagina = await contexto.newPage();
  await pagina.goto(link);
  await expect(pagina.getByText(nomeDoc).first()).toBeVisible();
  await expect(pagina.getByText(`A modalidade passou a pedir: ${nomeDoc}`)).toBeVisible();
  await contexto.close();
});

test("não desativa um tipo de documento que uma modalidade ainda pede", async ({ page }) => {
  await page.goto("/admin/tipos-documento");
  const item = page.getByRole("listitem").filter({ hasText: /Pedido em \d/ }).first();
  await item.getByRole("button", { name: "Desativar" }).click();
  await expect(item.getByRole("alert")).toContainText("Tire de lá antes de desativar.");
});
