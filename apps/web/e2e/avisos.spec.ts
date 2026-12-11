import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { API, cancelarTudo, categoriaDoFestival, criarContaConfirmada, entrarComo, linkDoEmail, type ContaTeste } from "./contas";
import { SEM_SESSAO, SESSAO_ADMIN } from "./sessoes";

// A organização avisa os inscritos de uma categoria: a tela conta quem recebe, pede confirmação, o e-mail chega e o
// histórico registra. O atleta vê "Adicionar ao calendário" na inscrição. Grava no banco: só no computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

const EVENTO = "festival-de-verao-2027";

async function semProblemasDeAcessibilidade(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}

let atleta: ContaTeste | null = null;
test.afterEach(async ({ request }) => {
  if (atleta) await cancelarTudo(request, atleta);
  atleta = null;
});

test("aviso em massa para uma categoria: confirma, chega por e-mail e fica no histórico; agenda na inscrição", async ({ page, browser, request }) => {
  atleta = await criarContaConfirmada(request, "Atleta Aviso");
  const categoriaId = await categoriaDoFestival(request, "surf", "surf-masculino-open");
  const criada = await request.post(`${API}/inscricoes`, {
    headers: { Authorization: `Bearer ${atleta.token}` },
    data: { categoriaId, responsavelCompete: true, camiseta: "M", aceiteRegulamento: true, aceiteTermo: true, aceiteImagem: false, integrantes: [] },
  });
  expect(criada.ok(), await criada.text()).toBe(true);
  const { id } = (await criada.json()) as { id: string };
  const assunto = `Mudança de horário ${Date.now()}`;

  // 1. A organização escreve o aviso e revisa: a tela diz para quantas pessoas vai.
  await page.goto(`/admin/eventos/${EVENTO}/avisos`);
  await expect(page.getByRole("heading", { level: 1, name: "Avisos aos inscritos" })).toBeVisible();
  await semProblemasDeAcessibilidade(page);
  await page.getByLabel("Modalidade").selectOption({ label: "Surf" });
  await page.getByLabel("Categoria").selectOption({ label: "Masculino Open" });
  await page.getByLabel("Assunto").fill(assunto);
  await page.getByLabel("Mensagem").fill("A largada passou para as 9h.\n\nO local continua o mesmo.");
  await page.getByRole("button", { name: "Revisar o envio" }).click();
  const pergunta = page.getByRole("alert").filter({ hasText: "O aviso vai para" });
  await expect(pergunta).toContainText(/\d+ pessoas?/);

  // 2. Confirma: o e-mail chega para o atleta e o histórico mostra o aviso.
  await page.getByRole("button", { name: "Confirmar e enviar" }).click();
  await expect(page.getByRole("status")).toContainText("Aviso enviado para");
  const link = await linkDoEmail(atleta.email, /minha-conta\/inscricoes/);
  expect(link).toContain("/minha-conta/inscricoes");
  await page.reload();
  const item = page.getByRole("listitem").filter({ hasText: assunto });
  await expect(item).toContainText("Surf · Masculino Open");
  await expect(item).toContainText("por Carla Menezes");

  // 3. Na inscrição, o atleta tem "Adicionar ao calendário" (Google Agenda e .ics).
  const contexto = await browser.newContext({ storageState: SEM_SESSAO });
  await entrarComo(contexto, atleta);
  const conta = await contexto.newPage();
  await conta.goto(`/minha-conta/inscricoes/${id}`);
  const google = conta.getByRole("link", { name: /Google Agenda/ });
  await expect(google).toHaveAttribute("href", /calendar\.google\.com\/calendar\/render\?action=TEMPLATE/);
  const ics = await conta.request.get(`/agenda/${EVENTO}/surf`);
  expect(ics.ok()).toBe(true);
  expect(ics.headers()["content-type"]).toContain("text/calendar");
  expect(await ics.text()).toContain("SUMMARY:Surf");
  await contexto.close();
});
