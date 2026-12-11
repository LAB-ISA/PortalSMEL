import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { API, cancelarTudo, categoriaDoFestival, criarContaConfirmada, entrarComo, linkDoEmail, type ContaTeste } from "./contas";
import { gerarCpf } from "./sessoes";

// Inscrição de verdade no Festival. Cada teste cria as próprias contas e cancela o que inscreveu no fim, para as vagas
// voltarem (o banco de teste não é apagado). Só no computador: no celular seriam as mesmas gravações em dobro.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});

const DUPLA = { modalidade: "beach-tennis", categoria: "bt-dupla-feminina-c" };
const INDIVIDUAL = { modalidade: "surf", categoria: "surf-feminino-open" };
const LOTADA = { modalidade: "surf", categoria: "exemplo-lista-de-espera" };

const responsaveis: ContaTeste[] = [];
test.afterEach(async ({ request }) => {
  for (const conta of responsaveis.splice(0)) await cancelarTudo(request, conta);
});

async function semProblemasDeAcessibilidade(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}

/** Do passo "Você" até o "Termo", aceitando o regulamento e o termo, e envia. */
async function concluirAssistente(page: Page, passosAteTermo: number) {
  const continuar = page.getByRole("button", { name: "Continuar" });
  for (let k = 0; k < passosAteTermo; k++) await continuar.click();
  await page.getByLabel(/Li e aceito o regulamento/).check();
  await page.getByLabel("Li e aceito o termo de responsabilidade.").check();
  await continuar.click();
  await page.getByRole("button", { name: /Enviar inscrição|Entrar na lista de espera/ }).click();
}

test("dupla: a parceira cria a conta pelo link e já entra na dupla", async ({ page, browser, request }) => {
  const marina = await criarContaConfirmada(request, "Responsável Dupla");
  responsaveis.push(marina);
  await entrarComo(page.context(), marina);
  const categoria = await categoriaDoFestival(request, DUPLA.modalidade, DUPLA.categoria);

  await page.goto(`/inscricao/${DUPLA.modalidade}/${categoria}`);
  await expect(page.getByRole("heading", { level: 1, name: "Inscrição" })).toBeVisible();
  await semProblemasDeAcessibilidade(page);
  // Você → Dupla → Documentos → Termo
  await concluirAssistente(page, 3);
  await expect(page.getByRole("heading", { name: "Inscrição feita!" })).toBeVisible();
  const link = await page.getByLabel("Link da equipe").inputValue();
  expect(link).toMatch(/\/convite\?token=/);
  await semProblemasDeAcessibilidade(page);

  // Quem recebe o link não tem conta: cria ali mesmo.
  const outra = await browser.newContext();
  const convite = await outra.newPage();
  await convite.goto(link.replace(/^https?:\/\/[^/]+/, ""));
  await expect(convite.getByRole("heading", { name: new RegExp(`${marina.nome} chamou você`) })).toBeVisible();
  await semProblemasDeAcessibilidade(convite);
  const email = `e2e.dupla.${Date.now()}@teste.exemplo`;
  await convite.getByLabel("Nome completo").fill("Bia Parceira");
  await convite.getByLabel("E-mail").fill(email);
  await convite.getByLabel("CPF").fill(gerarCpf());
  await convite.getByLabel("Data de nascimento").fill("20/02/1998");
  await convite.getByLabel("Senha", { exact: true }).fill("segredo123");
  await convite.getByLabel(/Li e aceito os termos/).check();
  await convite.getByRole("button", { name: "Criar conta e entrar na dupla" }).click();
  await expect(convite.getByRole("dialog", { name: "Falta confirmar seu e-mail" })).toBeVisible();
  await expect(convite.getByRole("heading", { name: "Confirme seu e-mail para continuar" })).toBeVisible();
  await outra.close();

  // A responsável vê a parceira na dupla e cancela (a vaga volta).
  await page.getByRole("link", { name: "Acompanhar inscrição" }).click();
  await expect(page.getByText("Bia Parceira").first()).toBeVisible();
  await semProblemasDeAcessibilidade(page);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Cancelar inscrição" }).click();
  await expect(page.getByText("Cancelada").first()).toBeVisible();
});

test("dupla: quem já tem conta entra pelo link com um clique", async ({ page, request }) => {
  const responsavel = await criarContaConfirmada(request, "Responsável Convite");
  responsaveis.push(responsavel);
  const categoria = await categoriaDoFestival(request, DUPLA.modalidade, DUPLA.categoria);
  const criada = await request.post(`${API}/inscricoes`, {
    headers: { Authorization: `Bearer ${responsavel.token}` },
    data: { categoriaId: categoria, responsavelCompete: true, camiseta: "M", aceiteRegulamento: true, aceiteTermo: true, aceiteImagem: false, integrantes: [] },
  });
  expect(criada.ok(), await criada.text()).toBe(true);
  const { conviteToken } = (await criada.json()) as { conviteToken: string };

  const convidada = await criarContaConfirmada(request, "Convidada");
  await entrarComo(page.context(), convidada);
  await page.goto(`/convite?token=${encodeURIComponent(conviteToken)}`);
  await expect(page.getByText(`Você vai entrar como ${convidada.nome}`, { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Entrar na dupla" }).click();
  await expect(page).toHaveURL(/\/minha-conta\/inscricoes\//);
  await expect(page.getByText(convidada.nome).first()).toBeVisible();
  await expect(page.getByText(responsavel.nome).first()).toBeVisible();
});

test("menor de idade: o responsável legal autoriza pelo link do e-mail", async ({ page, browser, request }) => {
  const mae = await criarContaConfirmada(request, "Mãe Teste");
  responsaveis.push(mae);
  await entrarComo(page.context(), mae);
  const categoria = await categoriaDoFestival(request, INDIVIDUAL.modalidade, INDIVIDUAL.categoria);
  const emailResponsavel = `e2e.resp.${Date.now()}@teste.exemplo`;

  await page.goto(`/inscricao/${INDIVIDUAL.modalidade}/${categoria}`);
  await page.getByLabel(/Só vou inscrever/).check();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Incluir menor sem conta" }).click();
  await page.getByLabel("Nome completo do atleta").fill("Júlia Teste");
  await page.getByLabel("Data de nascimento").fill("02/08/2011");
  await page.getByLabel("CPF do atleta").fill(gerarCpf());
  await page.getByLabel("Nome do responsável legal").fill("Paula Teste");
  await page.getByLabel("E-mail do responsável legal").fill(emailResponsavel);
  await semProblemasDeAcessibilidade(page);
  // Atleta → Documentos → Termo
  await concluirAssistente(page, 2);
  await expect(page.getByRole("heading", { name: "Inscrição feita!" })).toBeVisible();

  const link = await linkDoEmail(emailResponsavel, /autorizacao\?token=/);
  const outra = await browser.newContext();
  const autorizacao = await outra.newPage();
  await autorizacao.goto(link);
  await expect(autorizacao.getByRole("heading", { name: /Júlia Teste, \d+ anos, quer participar/ })).toBeVisible();
  await semProblemasDeAcessibilidade(autorizacao);
  await autorizacao.getByLabel("Nome completo").fill("Paula Teste");
  await autorizacao.getByLabel("CPF").fill(gerarCpf());
  for (const caixa of await autorizacao.getByRole("checkbox").all()) await caixa.check();
  await autorizacao.getByRole("button", { name: "Autorizar" }).click();
  await expect(autorizacao.getByRole("heading", { name: "Autorização registrada" })).toBeVisible();
  await outra.close();

  // O link só vale uma vez.
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "Link indisponível" })).toBeVisible();
});

test("categoria lotada: a inscrição entra na lista de espera", async ({ page, request }) => {
  const conta = await criarContaConfirmada(request, "Fila Teste");
  responsaveis.push(conta);
  await entrarComo(page.context(), conta);
  const categoria = await categoriaDoFestival(request, LOTADA.modalidade, LOTADA.categoria);

  await page.goto(`/inscricao/${LOTADA.modalidade}/${categoria}`);
  await expect(page.getByRole("heading", { level: 1, name: "Lista de espera" })).toBeVisible();
  // Você → Documentos → Termo
  await concluirAssistente(page, 2);
  await expect(page.getByRole("heading", { name: "Você entrou na lista de espera" })).toBeVisible();
  await page.getByRole("link", { name: "Acompanhar inscrição" }).click();
  await expect(page.getByText(/da fila/).first()).toBeVisible();
});

test("link de convite inválido mostra o aviso, sem quebrar", async ({ page }) => {
  await page.goto("/convite?token=nao-existe");
  await expect(page.getByRole("heading", { name: "Link indisponível" })).toBeVisible();
});

test("inscrição sem login manda para o login e volta", async ({ browser, request }) => {
  const categoria = await categoriaDoFestival(request, INDIVIDUAL.modalidade, INDIVIDUAL.categoria);
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  await page.goto(`/inscricao/${INDIVIDUAL.modalidade}/${categoria}`);
  await expect(page).toHaveURL(new RegExp(`/entrar\\?volta=%2Finscricao%2F${INDIVIDUAL.modalidade}`));
  await contexto.close();
});
