import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { API, cancelarTudo, categoriaDoFestival, criarContaConfirmada, inscricaoConfirmada, type ContaTeste } from "./contas";
import { SESSAO_ADMIN } from "./sessoes";

// Chaveamento: quem faz check-in entra na lista; a Carla cadastra participantes, sorteia, lança resultado (a chave trava), conduz uma partida no Controle de Partidas,
// manda um atrasado para a espera, substitui um desistente e abre o modo telão. Grava no banco (numa categoria criada
// só para o teste e removida no fim): só no computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

const CORRIDA = "corrida-de-saquarema-2027";

function tokenAdmin(): string {
  const sessao = JSON.parse(readFileSync(SESSAO_ADMIN, "utf8")) as { cookies: { name: string; value: string }[] };
  return sessao.cookies.find((c) => c.name === "sessao_admin")!.value;
}

/** Com PRINTS=<pasta>, guarda as telas para o relatório; sem isso não faz nada. */
async function print(page: Page, nome: string, so?: Locator) {
  if (!process.env.PRINTS) return;
  const caminho = `${process.env.PRINTS}/${nome}.png`;
  if (so) await so.screenshot({ path: caminho });
  else await page.screenshot({ path: caminho, fullPage: true });
}

async function semProblemasDeAcessibilidade(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}

let atleta: ContaTeste | null = null;
let categoriaTeste: string | null = null;
test.afterEach(async ({ request }) => {
  if (atleta) await cancelarTudo(request, atleta);
  if (categoriaTeste) await request.delete(`${API}/admin/categorias/${categoriaTeste}`, { headers: { Authorization: `Bearer ${tokenAdmin()}` } });
  atleta = null;
  categoriaTeste = null;
});

test("check-in entra na lista do chaveamento", async ({ request }) => {
  const admin = { Authorization: `Bearer ${tokenAdmin()}` };
  atleta = await criarContaConfirmada(request, "Atleta Chave");
  const { id } = await inscricaoConfirmada(request, atleta, tokenAdmin(), "surf", "surf-masculino-open");
  const categoriaId = await categoriaDoFestival(request, "surf", "surf-masculino-open");
  const presenca = await request.patch(`${API}/admin/inscricoes/${id}/presenca`, { headers: admin, data: { presencaDia: "PRESENTE" } });
  expect(presenca.ok()).toBe(true);
  const chave = (await (await request.get(`${API}/admin/categorias/${categoriaId}/chaveamento`, { headers: admin })).json()) as {
    sorteadoEm: string | null;
    participantes: { inscricaoId: string | null; situacao: string }[];
  };
  // Antes do sorteio entra no sorteio; depois dele, na lista de espera.
  expect(chave.participantes.find((p) => p.inscricaoId === id)?.situacao).toBe(chave.sorteadoEm ? "ESPERA" : "NO_SORTEIO");
  // Check-in desfeito tira da lista (quem não está na chave).
  await request.patch(`${API}/admin/inscricoes/${id}/presenca`, { headers: admin, data: { presencaDia: "PENDENTE" } });
  const depois = (await (await request.get(`${API}/admin/categorias/${categoriaId}/chaveamento`, { headers: admin })).json()) as {
    participantes: { inscricaoId: string | null }[];
  };
  expect(depois.participantes.some((p) => p.inscricaoId === id)).toBe(false);
});

test("sorteio, placar que trava a chave, lista de espera, substituição e modo telão", async ({ page, request }) => {
  test.setTimeout(90_000);
  const admin = { Authorization: `Bearer ${tokenAdmin()}` };
  const sufixo = String(Date.now()).slice(-6);
  const modalidade = (await (await request.get(`${API}/eventos/${CORRIDA}/modalidades/corrida-5k`)).json()) as { id: string };
  const criada = await request.post(`${API}/admin/modalidades/${modalidade.id}/categorias`, {
    headers: admin,
    data: { nome: `Teste Chave ${sufixo}`, genero: "livre", atletasMin: 1, atletasMax: 1, limiteVagas: 10 },
  });
  expect(criada.ok(), await criada.text()).toBe(true);
  categoriaTeste = ((await criada.json()) as { id: string }).id;
  page.on("dialog", (d) => d.accept());

  await page.goto(`/admin/eventos/${CORRIDA}/chaveamento`);
  await expect(page.getByRole("heading", { level: 1, name: "Chaveamento" })).toBeVisible();
  // As categorias ficam dentro da modalidade: abre a da Corrida 5 km antes.
  const corrida = page.locator("details").filter({ hasText: `Teste Chave ${sufixo}` });
  if (!(await corrida.evaluate((d: HTMLDetailsElement) => d.open))) await corrida.locator("summary").click();
  await page.getByRole("link", { name: new RegExp(`Teste Chave ${sufixo}`) }).click();
  await expect(page.getByRole("heading", { level: 1, name: `Chaveamento · Teste Chave ${sufixo}` })).toBeVisible();

  const nomes = ["Ana", "Bia", "Caio", "Davi", "Eva"].map((n) => `${n} ${sufixo}`);
  for (const nome of nomes) {
    await page.getByLabel("Cadastrar participante sem inscrição").fill(nome);
    await page.getByRole("button", { name: "Cadastrar", exact: true }).click();
    await expect(page.getByRole("status")).toContainText(`${nome} cadastrado.`);
  }
  const linha = (nome: string) => page.getByRole("listitem").filter({ hasText: nome });
  // A marcação vale quando a API responde (a caixa muda depois de salvar).
  await linha(nomes[0]).getByLabel("Cabeça de chave").click();
  await expect(linha(nomes[0]).getByLabel("Cabeça de chave")).toBeChecked();
  await expect(page.getByText("5 participantes no sorteio, 1 cabeças de chave", { exact: false })).toBeVisible();
  await semProblemasDeAcessibilidade(page);

  await page.getByLabel("Formato").selectOption("MATA_MATA");
  await page.getByRole("button", { name: "Fazer o sorteio" }).click();
  await expect(page.getByRole("heading", { name: "Chave e placares" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Mata-mata" }).getByRole("heading", { name: "Final", exact: true })).toBeVisible();
  // 5 numa chave de 8: três folgas, e o cabeça de chave é um dos que folgam.
  await expect(page.getByText("folga, avança direto")).toHaveCount(3);

  // Atrasado: vai para a espera; incluir e refazer põe na chave.
  await page.getByLabel("Cadastrar participante sem inscrição").fill(`Fábio ${sufixo}`);
  await page.getByRole("button", { name: "Cadastrar", exact: true }).click();
  await linha(`Fábio ${sufixo}`).getByRole("button", { name: "Incluir no sorteio" }).click();
  await expect(page.getByText("A lista mudou depois do sorteio")).toBeVisible();
  await page.getByRole("button", { name: "Refazer sorteio" }).click();
  await expect(page.getByText("folga, avança direto")).toHaveCount(2);

  // Primeiro resultado (lançado direto, partida não acompanhada ao vivo): a chave trava.
  await page.getByRole("button", { name: "Lançar resultado" }).first().click();
  await page.getByLabel(/^Placar de /).first().fill("2");
  await page.getByLabel(/^Placar de /).nth(1).fill("1");
  await page.getByRole("button", { name: "Salvar resultado" }).click();
  await expect(page.getByRole("status").first()).toContainText("Resultado salvo.");
  await expect(page.getByText("A chave travou com o primeiro placar")).toBeVisible();
  await expect(page.getByRole("button", { name: "Refazer sorteio" })).toHaveCount(0);

  // Depois do placar, quem chega fica na espera e só entra substituindo um desistente.
  await page.getByLabel("Cadastrar participante sem inscrição").fill(`Gil ${sufixo}`);
  await page.getByRole("button", { name: "Cadastrar", exact: true }).click();
  await expect(linha(`Gil ${sufixo}`).getByRole("button", { name: "Incluir no sorteio" })).toHaveCount(0);
  const sai = page.getByLabel("Quem desistiu");
  const opcao = (await sai.locator("option").nth(1).textContent())!;
  await sai.selectOption({ label: opcao });
  await page.getByLabel("Quem entra (lista de espera)").selectOption({ label: `Gil ${sufixo}` });
  await page.getByRole("button", { name: "Substituir", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Substituição feita.");
  await expect(page.getByText(`Substituído por Gil ${sufixo}`)).toBeVisible();

  // Controle de Partidas: iniciar, pontuar, pausar, retomar e finalizar, com a página pública se atualizando sozinha.
  const publico = await page.context().newPage();
  await publico.goto(`/eventos/${CORRIDA}`);
  const bloco = publico.locator("#ao-vivo").getByRole("group", { name: new RegExp(`Teste Chave ${sufixo}`) });
  await expect(bloco).toBeVisible();

  await page.goto(`/admin/eventos/${CORRIDA}/chaveamento/partidas`);
  await expect(page.getByRole("heading", { level: 1, name: "Controle de Partidas" })).toBeVisible();
  await print(page, "1-lista-de-partidas");
  await page.getByRole("link").filter({ hasText: `Teste Chave ${sufixo}` }).filter({ hasText: "Programada" }).first().click();
  await page.getByRole("button", { name: "Iniciar partida" }).click();
  await expect(page.getByText("Em andamento", { exact: true }).filter({ visible: true })).toBeVisible();
  const mais = page.getByRole("button", { name: /^\+1 ponto para / });
  await mais.first().click();
  await mais.first().click();
  await mais.nth(1).click();
  await expect(page.getByRole("status")).toContainText("confirmado");
  await expect(page.getByLabel(/^Placar de /).first()).toHaveText("2");
  // O público vê o parcial sem recarregar a página.
  await expect(bloco.getByRole("list", { name: "Partidas em andamento" })).toContainText("2 × 1", { timeout: 15_000 });
  await print(page, "2-controle-em-andamento");
  await print(publico, "5-publico-ao-vivo", bloco);

  await semProblemasDeAcessibilidade(page);
  await page.getByRole("button", { name: "Pausar" }).click();
  await expect(page.getByText("Pausada", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(mais).toHaveCount(0);
  await expect(bloco.getByText("Pausada").first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Retomar" }).click();
  await expect(mais.first()).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await print(page, "3-controle-celular");
  await publico.setViewportSize({ width: 390, height: 844 });
  await print(publico, "6-publico-celular", bloco);

  await page.getByRole("button", { name: "Finalizar", exact: true }).click();
  await expect(page.getByText("Finalizada", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Iniciar partida" })).toHaveCount(0);
  await page.getByText("Ver histórico").click();
  await expect(page.getByText("Partida iniciada")).toBeVisible();
  await expect(page.getByText("Partida pausada")).toBeVisible();
  await expect(page.getByText("Partida retomada")).toBeVisible();
  await print(page, "4-finalizada-com-historico");
  await page.setViewportSize({ width: 1280, height: 720 });
  await publico.close();

  // Os placares chegam aos resultados da categoria, que mostram de onde vêm os jogos.
  await page.goto(`/admin/eventos/${CORRIDA}/resultados`);
  await page.getByRole("navigation", { name: "Modalidades" }).getByRole("button", { name: /Corrida 5 km/ }).click();
  await page.getByRole("group", { name: "Categorias de Corrida 5 km" }).getByRole("button", { name: new RegExp(`Teste Chave ${sufixo}`) }).click();
  await expect(page.getByText("Os jogos desta categoria vêm do chaveamento.")).toBeVisible();
  await page.getByRole("link", { name: "Abrir o chaveamento" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `Chaveamento · Teste Chave ${sufixo}` })).toBeVisible();

  // Modo telão: sem controles do painel.
  const [telao] = await Promise.all([page.waitForEvent("popup"), page.getByRole("link", { name: "Abrir modo telão" }).click()]);
  await expect(telao.getByRole("heading", { level: 1, name: `Teste Chave ${sufixo}` })).toBeVisible();
  await expect(telao.getByRole("heading", { name: "Próximas partidas" })).toBeVisible();
  await expect(telao.getByRole("button", { name: /placar|sorteio/i })).toHaveCount(0);
  await semProblemasDeAcessibilidade(telao);
  // Cabe numa TV sem rolagem.
  await telao.setViewportSize({ width: 1920, height: 1080 });
  await expect(telao.getByRole("region", { name: "Mata-mata" })).toBeVisible();
  expect(await telao.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  await print(telao, "13-telao-chave");
});
