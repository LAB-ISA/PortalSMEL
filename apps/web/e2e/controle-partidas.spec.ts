import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { API, codigoDoEmail } from "./contas";
import { SEM_SESSAO, SESSAO_ADMIN } from "./sessoes";

// Controle de Partidas com duas pessoas ao mesmo tempo: o Gestor da modalidade conduz, a Administração acompanha,
// assume e devolve, e a correção do Gestor passa pela aprovação. Cria gestor e categoria só para o teste e desfaz no
// fim: só no computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

const EVENTO = "corrida-de-saquarema-2027";
const MODALIDADE = "corrida-10k";

function tokenAdmin(): string {
  const sessao = JSON.parse(readFileSync(SESSAO_ADMIN, "utf8")) as { cookies: { name: string; value: string }[] };
  return sessao.cookies.find((c) => c.name === "sessao_admin")!.value;
}

/** Com PRINTS=<pasta>, guarda as telas para o relatório; sem isso não faz nada. */
async function print(page: Page, nome: string) {
  if (process.env.PRINTS) await page.screenshot({ path: `${process.env.PRINTS}/${nome}.png`, fullPage: true });
}

/** O painel guarda a tela anterior escondida: só vale o que está à vista. */
const visivel = (page: Page, texto: string | RegExp) => page.getByText(texto, { exact: typeof texto === "string" }).filter({ visible: true });
const esperaDaTela = { timeout: 15_000 };

let limpeza: (() => Promise<void>) | null = null;
test.afterEach(async () => {
  await limpeza?.();
  limpeza = null;
});

test("duas pessoas na mesma partida: gestor controla, administração assume e aprova a correção", async ({ page, browser, request }) => {
  test.setTimeout(150_000);
  const sufixo = String(Date.now()).slice(-6);
  const admin = { Authorization: `Bearer ${tokenAdmin()}` };
  const gestor = { nome: `Gestor Corrida ${sufixo}`, email: `gestor.controle.${sufixo}@organizacao.exemplo`, provisoria: `Provisoria${sufixo}!`, nova: `MinhaSenha${sufixo}!` };

  const criado = await request.post(`${API}/admin/gestores`, { headers: admin, data: { nome: gestor.nome, email: gestor.email, senha: gestor.provisoria } });
  expect(criado.ok(), await criado.text()).toBe(true);
  const gestorId = ((await criado.json()) as { id: string }).id;
  const modalidades = (await (await request.get(`${API}/admin/modalidades?evento=${EVENTO}`, { headers: admin })).json()) as { id: string; slug: string }[];
  const modalidadeId = modalidades.find((m) => m.slug === MODALIDADE)!.id;
  let categoriaId = "";
  limpeza = async () => {
    await request.patch(`${API}/admin/modalidades/${modalidadeId}`, { headers: admin, data: { coordenadorId: null } });
    await request.patch(`${API}/admin/gestores/${gestorId}`, { headers: admin, data: { ativo: false } });
    if (categoriaId) await request.delete(`${API}/admin/categorias/${categoriaId}`, { headers: admin });
  };
  expect((await request.patch(`${API}/admin/modalidades/${modalidadeId}`, { headers: admin, data: { coordenadorId: gestorId } })).ok()).toBe(true);

  // Categoria com chave de 4 e duas quadras.
  const categoria = await request.post(`${API}/admin/modalidades/${modalidadeId}/categorias`, {
    headers: admin,
    data: { nome: `Teste Controle ${sufixo}`, genero: "livre", atletasMin: 1, atletasMax: 1, limiteVagas: 10 },
  });
  expect(categoria.ok(), await categoria.text()).toBe(true);
  categoriaId = ((await categoria.json()) as { id: string }).id;
  const chaveamento = `${API}/admin/categorias/${categoriaId}/chaveamento`;
  for (const nome of ["Ana", "Bia", "Caio", "Davi"]) {
    expect((await request.post(`${chaveamento}/participantes`, { headers: admin, data: { nome: `${nome} ${sufixo}` } })).ok()).toBe(true);
  }
  expect((await request.post(`${chaveamento}/sorteio`, { headers: admin, data: { formato: "MATA_MATA" } })).ok()).toBe(true);
  let quadra = 0;
  for (const partida of ["m0-0", "m0-1", "m0-2", "m1-0", "m1-1", "m1-2"]) {
    if (quadra === 2) break;
    const r = await request.put(`${chaveamento}/agenda/${partida}`, { headers: admin, data: { horario: `1${quadra}:00`, quadra: `Quadra ${quadra + 1}` } });
    if (r.ok()) quadra++;
  }
  expect(quadra).toBe(2);

  // O gestor entra pela primeira vez e troca a senha.
  const contexto = await browser.newContext({ storageState: SEM_SESSAO });
  const tela = await contexto.newPage();
  await tela.goto("/entrar");
  await tela.getByLabel("E-mail").fill(gestor.email);
  await tela.getByLabel("Senha", { exact: true }).fill(gestor.provisoria);
  await tela.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(tela).toHaveURL("/entrar/codigo");
  await tela.getByLabel("Código").fill(await codigoDoEmail(gestor.email));
  await tela.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(tela).toHaveURL("/admin/trocar-senha");
  await expect(tela.getByRole("heading", { level: 1, name: "Crie a sua senha" })).toBeVisible();
  await tela.goto("/admin/trocar-senha");
  // Um envio com a confirmação errada antes (como em gestores.spec): garante que a tela já responde ao toque.
  await tela.getByLabel("Senha atual").fill(gestor.provisoria);
  await tela.getByLabel("Senha nova", { exact: true }).fill(gestor.nova);
  await tela.getByLabel("Repita a senha nova").fill(`${gestor.nova}x`);
  await tela.getByRole("button", { name: "Salvar a senha nova" }).click();
  await expect(tela.getByText("As duas senhas não são iguais")).toBeVisible();
  await tela.getByLabel("Senha atual").fill(gestor.provisoria);
  await tela.getByLabel("Senha nova", { exact: true }).fill(gestor.nova);
  await tela.getByLabel("Repita a senha nova").fill(gestor.nova);
  await tela.getByRole("button", { name: "Salvar a senha nova" }).click();
  await expect(tela).toHaveURL(/\/admin\?senha=trocada$/);
  await tela.setViewportSize({ width: 390, height: 844 }); // o gestor usa o celular na quadra
  tela.on("dialog", (d) => d.accept());
  page.on("dialog", (d) => d.accept());

  // Lista: só a modalidade dele, com filtro por quadra.
  await tela.goto(`/admin/eventos/${EVENTO}/chaveamento/partidas`);
  const cartoes = tela.getByRole("main").getByRole("listitem").filter({ hasText: `Teste Controle ${sufixo}` });
  await expect(cartoes).toHaveCount(2);
  await tela.getByRole("navigation", { name: "Filtrar por quadra" }).getByRole("link", { name: "Quadra 1" }).click();
  await expect(cartoes).toHaveCount(1);
  // Nada passa da largura do celular.
  expect(await tela.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await print(tela, "7-gestor-lista-quadra");
  await cartoes.getByRole("link").click();

  // O gestor inicia; a Administração abre a mesma partida e só acompanha.
  await tela.getByRole("button", { name: "Iniciar partida" }).click();
  await expect(visivel(tela, "Em andamento")).toBeVisible();
  await page.goto(tela.url());
  await expect(visivel(page, /está controlando esta partida/)).toBeVisible();
  await expect(page.getByRole("button", { name: /^\+1 ponto para / })).toHaveCount(0);
  await print(page, "8-administracao-acompanhando");

  // Ponto do gestor aparece sozinho na tela da Administração.
  await tela.getByRole("button", { name: /^\+1 ponto para / }).first().click();
  await expect(tela.getByLabel(/^Placar de /).first()).toHaveText("1");
  await expect(page.getByLabel(/^Placar de /).first()).toHaveText("1", esperaDaTela);

  // Modo telão: abre em outra aba, só com o placar, e acompanha o controle.
  const [telao] = await Promise.all([page.context().waitForEvent("page"), page.getByRole("link", { name: "Modo telão" }).click()]);
  await telao.setViewportSize({ width: 1920, height: 1080 });
  await expect(telao.getByRole("status")).toHaveText("Ao vivo");
  await expect(telao.getByLabel(/^Placar de /).first()).toHaveText("1");
  await expect(telao.getByRole("button", { name: /ponto|Pausar|Finalizar/ })).toHaveCount(0);
  expect(await telao.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  await tela.getByRole("button", { name: /^\+1 ponto para / }).nth(1).click();
  await expect(telao.getByLabel(/^Placar de /).nth(1)).toHaveText("1", esperaDaTela);
  await tela.getByRole("button", { name: /^−1 ponto de / }).nth(1).click();
  await expect(telao.getByLabel(/^Placar de /).nth(1)).toHaveText("0", esperaDaTela);
  if (process.env.PRINTS) await telao.screenshot({ path: `${process.env.PRINTS}/11-telao-ao-vivo.png` });

  // Versão velha é recusada sem gravar (o que duas telas fariam ao salvar juntas).
  const partidaId = tela.url().split("/").pop()!;
  const velha = await request.put(`${chaveamento}/placares/${partidaId}`, { headers: admin, data: { a: 9, b: 9, finalizada: false, versao: 0 } });
  expect(velha.status()).toBe(409);

  // A Administração assume; o gestor é avisado e não toma de volta enquanto ela está com a tela aberta.
  await page.getByRole("button", { name: "Assumir o controle" }).click();
  await expect(page.getByRole("button", { name: /^\+1 ponto para / })).toHaveCount(2);
  await expect(visivel(tela, /está controlando esta partida/)).toBeVisible(esperaDaTela);
  await expect(tela.getByRole("button", { name: "Assumir o controle" })).toBeDisabled();
  await print(tela, "9-gestor-avisado");

  // Devolve: o gestor volta a controlar e finaliza.
  await page.getByRole("button", { name: "Passar o controle para outra pessoa" }).click();
  await expect(tela.getByRole("button", { name: /^\+1 ponto para / })).toHaveCount(2, esperaDaTela);
  await tela.getByRole("button", { name: "Finalizar", exact: true }).click();
  await expect(visivel(tela, "Finalizada")).toBeVisible();

  // Correção: o gestor pede, a Administração aprova.
  await tela.getByRole("button", { name: "Solicitar correção" }).click();
  await tela.getByLabel(/^Placar correto de /).first().fill("3");
  await tela.getByLabel(/^Placar correto de /).nth(1).fill("2");
  await expect(tela.getByRole("button", { name: "Enviar pedido" })).toBeDisabled();
  await tela.getByLabel("Motivo da correção").fill("Faltaram pontos na marcação.");
  await tela.getByRole("button", { name: "Enviar pedido" }).click();
  await expect(visivel(tela, "Em revisão")).toBeVisible();
  await expect(tela.getByRole("button", { name: "Aprovar correção" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Aprovar correção" })).toBeVisible(esperaDaTela);
  await expect(page.getByLabel(/^Placar de /).first()).toHaveText("1");
  await print(page, "10-pedido-de-correcao");
  await page.getByRole("button", { name: "Aprovar correção" }).click();
  await expect(page.getByLabel(/^Placar de /).first()).toHaveText("3");
  await expect(tela.getByLabel(/^Placar de /).first()).toHaveText("3", esperaDaTela);

  await expect(telao.getByRole("status")).toHaveText("Fim de jogo", esperaDaTela);
  await expect(telao.getByLabel(/^Placar de /).first()).toHaveText("3", esperaDaTela);
  if (process.env.PRINTS) await telao.screenshot({ path: `${process.env.PRINTS}/12-telao-fim.png` });
  await telao.close();
  await contexto.close();
});
