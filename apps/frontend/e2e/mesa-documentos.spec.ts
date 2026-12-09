import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { cancelarTudo, criarContaConfirmada, inscricaoComDocumentos, type ContaTeste } from "./contas";
import { SESSAO_ADMIN } from "./sessoes";

// Mesa de documentos do evento: filtro por modalidade e os atalhos de teclado (A aprova, R recusa, J/K andam, Esc
// cancela). Usa Skimboard e SUP, que nenhum outro teste lê. Grava no banco: só no computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

async function semProblemasDeAcessibilidade(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}

let atleta: ContaTeste | null = null;
test.afterEach(async ({ request }) => {
  if (atleta) await cancelarTudo(request, atleta);
  atleta = null;
});

test("filtra pela modalidade e analisa os documentos pelo teclado", async ({ page, request }) => {
  atleta = await criarContaConfirmada(request, "Atleta Mesa");
  await inscricaoComDocumentos(request, atleta, "skimboard", "skimboard-open");
  await inscricaoComDocumentos(request, atleta, "sup", "sup-feminina-amador");

  await page.goto("/admin/eventos/festival-de-verao-2027/documentos");
  const filtro = page.getByLabel("Modalidade ou projeto");
  const doAtleta = page.getByRole("listitem").filter({ hasText: atleta.nome });

  // 1. O filtro mostra os documentos de quem está inscrito naquela modalidade.
  await filtro.selectOption("Skimboard");
  await expect(doAtleta.first()).toBeVisible();
  await filtro.selectOption("SUP");
  await expect(doAtleta.first()).toBeVisible();
  await filtro.selectOption("Skimboard");
  await expect(doAtleta.first()).toBeVisible();
  const antes = await doAtleta.count();
  expect(antes).toBeGreaterThan(1);
  await semProblemasDeAcessibilidade(page);

  // 2. R abre a recusa com o foco no motivo; Esc fecha.
  await doAtleta.first().getByRole("button").click();
  await page.keyboard.press("r");
  await expect(page.getByLabel("Motivo principal")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Confirmar recusa" })).toHaveCount(0);

  // 3. A aprova: o documento sai de "Para analisar" e a seleção passa para outro.
  await page.keyboard.press("a");
  const aviso = page.getByRole("status").filter({ hasText: "Aprovado:" });
  await expect(aviso).toContainText(atleta.nome);
  await expect(doAtleta).toHaveCount(antes - 1);
  await expect(page.locator('li [aria-current="true"]')).toHaveCount(1);

  // 4. J e K andam pela lista.
  await doAtleta.first().getByRole("button").click();
  const primeiro = await page.locator('li:has([aria-current="true"])').getAttribute("id");
  await page.keyboard.press("j");
  await expect.poll(() => page.locator('li:has([aria-current="true"])').getAttribute("id")).not.toBe(primeiro);
  await page.keyboard.press("k");
  await expect.poll(() => page.locator('li:has([aria-current="true"])').getAttribute("id")).toBe(primeiro);

  // 5. Recusa pelo teclado: R, escolhe o motivo, escreve a observação e Enter confirma.
  await page.keyboard.press("r");
  await page.getByLabel("Motivo principal").selectOption("Não é o documento pedido");
  await page.getByLabel("Observação adicional (opcional)").fill("Envie o termo assinado");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Recusado:" })).toBeVisible();
  await expect(doAtleta).toHaveCount(antes - 2);

  await page.getByRole("tab", { name: /Recusados/ }).click();
  await doAtleta.first().getByRole("button").click();
  await expect(page.getByText("Motivo da recusa: Não é o documento pedido — Envie o termo assinado")).toBeVisible();
});
