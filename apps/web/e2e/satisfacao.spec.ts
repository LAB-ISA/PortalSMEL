import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { API, cancelarTudo, criarContaConfirmada, entrarComo, inscricaoConfirmada, type ContaTeste } from "./contas";
import { SEM_SESSAO, SESSAO_ADMIN } from "./sessoes";

// Depois do check-in: o atleta presente imprime o certificado e responde a pesquisa de satisfação, e a organização vê
// a resposta na aba Satisfação do evento. Grava no banco: só no computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

const EVENTO = "festival-de-verao-2027";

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

test("presente no check-in: certificado, pesquisa de satisfação e o resultado no painel", async ({ page, browser, request }) => {
  atleta = await criarContaConfirmada(request, "Atleta Satisfeito");
  const { id } = await inscricaoConfirmada(request, atleta, tokenAdmin(), "surf", "surf-masculino-open");

  const contexto = await browser.newContext({ storageState: SEM_SESSAO });
  await entrarComo(contexto, atleta);
  const conta = await contexto.newPage();

  // Antes da presença não há certificado.
  await conta.goto(`/minha-conta/inscricoes/${id}`);
  await expect(conta.getByRole("heading", { name: "Depois da prova" })).toHaveCount(0);
  await conta.goto(`/minha-conta/inscricoes/${id}/certificado`);
  await expect(conta.getByRole("heading", { name: "Certificado ainda não disponível" })).toBeVisible();

  const presenca = await request.patch(`${API}/admin/inscricoes/${id}/presenca`, {
    headers: { Authorization: `Bearer ${tokenAdmin()}` },
    data: { presencaDia: "PRESENTE" },
  });
  expect(presenca.ok()).toBe(true);

  await conta.goto(`/minha-conta/inscricoes/${id}`);
  await conta.getByRole("link", { name: "Certificado de participação" }).click();
  await expect(conta).toHaveURL(`/minha-conta/inscricoes/${id}/certificado`);
  const certificado = conta.getByRole("article", { name: `Certificado de ${atleta.nome}` });
  await expect(certificado).toContainText("Festival de Verão");
  await expect(certificado).toContainText("Surf");
  await semProblemasDeAcessibilidade(conta);

  await conta.goto(`/minha-conta/inscricoes/${id}`);
  const comentario = `Organização nota dez ${atleta.nome}`;
  await conta.getByRole("group", { name: "Que nota você dá para a prova?" }).getByText("Ótima").click();
  await conta.getByLabel("Quer contar mais? (opcional)").fill(comentario);
  await semProblemasDeAcessibilidade(conta);
  await conta.getByRole("button", { name: "Enviar resposta" }).click();
  // A tela atualiza com a resposta gravada no lugar do formulário.
  await expect(conta.getByRole("status").filter({ hasText: /Você respondeu a pesquisa de satisfação: nota 5/ })).toBeVisible();
  await conta.reload();
  await expect(conta.getByRole("button", { name: "Enviar resposta" })).toHaveCount(0);
  await contexto.close();

  await page.goto(`/admin/eventos/${EVENTO}/satisfacao`);
  await expect(page.getByRole("heading", { level: 1, name: "Satisfação" })).toBeVisible();
  await expect(page.getByText(comentario)).toBeVisible();
  await semProblemasDeAcessibilidade(page);
});
