import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { cancelarTudo, criarContaConfirmada, entrarComo, inscricaoConfirmada, type ContaTeste } from "./contas";
import { SEM_SESSAO, SESSAO_ADMIN } from "./sessoes";

// O atleta confirmado abre o comprovante com o QR; a organização usa o link do QR no check-in, marca a chegada e
// desfaz, e a súmula lista o atleta. Grava no banco: só no computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

const EVENTO = "festival-de-verao-2027";

/** Token da Carla da sessão que o projeto `setup` gravou (sem novo login: o login tem limite de tentativas). */
function tokenAdmin(): string {
  const sessao = JSON.parse(readFileSync(SESSAO_ADMIN, "utf8")) as { cookies: { name: string; value: string }[] };
  return sessao.cookies.find((c) => c.name === "sessao_admin")!.value;
}

async function semProblemasDeAcessibilidade(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}

let atleta: ContaTeste | null = null;
test.afterEach(async ({ request }) => {
  if (atleta) await cancelarTudo(request, atleta);
  atleta = null;
});

test("comprovante com QR e check-in pelo link do QR, com a súmula para imprimir", async ({ page, browser, request }) => {
  atleta = await criarContaConfirmada(request, "Atleta Check-in");
  const { id, protocolo } = await inscricaoConfirmada(request, atleta, tokenAdmin(), "surf", "surf-masculino-open");

  // 1. O atleta vê o comprovante a partir do detalhe da inscrição.
  const contexto = await browser.newContext({ storageState: SEM_SESSAO });
  await entrarComo(contexto, atleta);
  const conta = await contexto.newPage();
  await conta.goto(`/minha-conta/inscricoes/${id}`);
  await conta.getByRole("link", { name: "Ver o comprovante" }).click();
  await expect(conta).toHaveURL(`/minha-conta/inscricoes/${id}/comprovante`);
  const comprovante = conta.getByRole("article", { name: "Comprovante de inscrição" });
  await expect(comprovante).toBeVisible();
  await expect(comprovante.getByText(protocolo, { exact: true })).toBeVisible();
  await expect(comprovante.getByRole("img", { name: `QR do check-in da inscrição ${protocolo}` }).locator("svg")).toBeVisible();
  await expect(conta.getByRole("button", { name: "Imprimir ou salvar em PDF" })).toBeVisible();
  await semProblemasDeAcessibilidade(conta);
  await contexto.close();

  // 2. A organização abre o link do QR: o check-in já mostra a inscrição.
  await page.goto(`/admin/eventos/${EVENTO}/check-in?protocolo=${protocolo}`);
  await expect(page.getByRole("heading", { level: 1, name: "Check-in" })).toBeVisible();
  await expect(page.getByLabel("Buscar no evento")).toHaveValue(protocolo);
  const cartao = page.getByRole("listitem").filter({ hasText: protocolo });
  await expect(cartao).toHaveCount(1);
  await semProblemasDeAcessibilidade(page);
  await cartao.getByRole("button", { name: `Chegou: ${protocolo}` }).click();
  await expect(page.getByRole("status")).toContainText("chegou");
  await expect(cartao.getByText("Chegou", { exact: true })).toBeVisible();

  // A marcação ficou salva: buscando de novo pelo nome, continua marcada; e dá para desfazer.
  await page.reload();
  await page.getByLabel("Buscar no evento").fill(atleta.nome.toLowerCase());
  await expect(page.getByRole("listitem").filter({ hasText: protocolo }).getByText("Chegou", { exact: true })).toBeVisible();

  // 3. A súmula da categoria lista o atleta, já marcado.
  await page.goto(`/admin/sumula/${EVENTO}?categoria=${await categoriaDaInscricao(page, protocolo)}`);
  await expect(page.getByRole("heading", { level: 1, name: /Súmula de presença · Surf · Masculino Open/ })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: protocolo })).toContainText(atleta.nome);
  await semProblemasDeAcessibilidade(page);

  await page.goto(`/admin/eventos/${EVENTO}/check-in?protocolo=${protocolo}`);
  await page.getByRole("button", { name: `Desfazer: ${protocolo}` }).click();
  await expect(page.getByRole("status")).toContainText("marcação desfeita");
});

/** A categoria vem do seletor do check-in, já posicionado na categoria da inscrição do QR. */
async function categoriaDaInscricao(page: Page, protocolo: string): Promise<string> {
  await page.goto(`/admin/eventos/${EVENTO}/check-in?protocolo=${protocolo}`);
  return page.getByLabel("Categoria").inputValue();
}
