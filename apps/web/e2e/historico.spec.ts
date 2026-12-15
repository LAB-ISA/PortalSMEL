import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { API, cancelarTudo, categoriaDoFestival, criarContaConfirmada, entrarComo, inscricaoConfirmada, type ContaTeste } from "./contas";
import { SEM_SESSAO, SESSAO_ADMIN } from "./sessoes";

// Histórico do atleta, a corrente inteira: inscrição confirmada, presença no check-in, a organização salva e publica
// o resultado com o nome do inscrito (o servidor liga a colocação), e a pessoa vê tudo em Minha conta › Meu histórico.
// Grava no banco: só no computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});

const EVENTO = "festival-de-verao-2027";

function tokenAdmin(): string {
  const sessao = JSON.parse(readFileSync(SESSAO_ADMIN, "utf8")) as { cookies: { name: string; value: string }[] };
  return sessao.cookies.find((c) => c.name === "sessao_admin")!.value;
}

type ResultadoPainel = { categoriaId: string; publicado: boolean; classificacao: { posicao: number; nome: string }[]; grupos: unknown; mataMata: unknown };

let atleta: ContaTeste | null = null;
let restaurar: (() => Promise<void>) | null = null;
test.afterEach(async ({ request }) => {
  if (restaurar) await restaurar();
  if (atleta) await cancelarTudo(request, atleta);
  atleta = null;
  restaurar = null;
});

test("Meu histórico mostra a participação, a colocação publicada e o certificado", async ({ browser, request }) => {
  const admin = { Authorization: `Bearer ${tokenAdmin()}` };
  atleta = await criarContaConfirmada(request, "Atleta Historico");
  const { id } = await inscricaoConfirmada(request, atleta, tokenAdmin(), "surf", "surf-masculino-open");
  const presenca = await request.patch(`${API}/admin/inscricoes/${id}/presenca`, { headers: admin, data: { presencaDia: "PRESENTE" } });
  expect(presenca.ok()).toBe(true);

  // Guarda o resultado da categoria como estava, para devolver no fim.
  const categoriaId = await categoriaDoFestival(request, "surf", "surf-masculino-open");
  const antes = ((await (await request.get(`${API}/admin/resultados?evento=${EVENTO}`, { headers: admin })).json()) as ResultadoPainel[]).find(
    (r) => r.categoriaId === categoriaId,
  );
  const salvar = (corpo: object) => request.put(`${API}/admin/categorias/${categoriaId}/resultado`, { headers: admin, data: corpo });
  restaurar = async () => {
    const corpo = antes
      ? { classificacao: antes.classificacao.map(({ posicao, nome }) => ({ posicao, nome })), grupos: antes.grupos, mataMata: antes.mataMata, publicado: antes.publicado }
      : { classificacao: [], grupos: null, mataMata: null, publicado: false };
    await salvar(corpo);
  };

  const salvo = await salvar({
    classificacao: [
      { posicao: 1, nome: "Convidado de fora" },
      { posicao: 2, nome: atleta.nome.toLowerCase() },
    ],
    grupos: null,
    mataMata: null,
    publicado: true,
  });
  expect(salvo.ok(), await salvo.text()).toBe(true);
  // O painel vê quem ficou ligado a um inscrito, sem o id da inscrição.
  const noPainel = (await salvo.json()) as { classificacao: Record<string, unknown>[] };
  expect(noPainel.classificacao.map((c) => c.ligado)).toEqual([false, true]);
  expect(JSON.stringify(noPainel)).not.toContain("inscricaoId");

  const contexto = await browser.newContext({ storageState: SEM_SESSAO });
  await entrarComo(contexto, atleta);
  const page = await contexto.newPage();
  await page.goto("/minha-conta/historico");
  await expect(page.getByRole("heading", { name: "Meu histórico" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Seções da conta" }).getByRole("link", { name: "Meu histórico" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  const participacao = page.getByRole("listitem").filter({ hasText: "Festival de Verão" });
  await expect(participacao).toContainText("Surf");
  await expect(participacao).toContainText("Presente");
  await expect(participacao).toContainText("2º lugar");
  await expect(participacao.getByRole("link", { name: "Certificado" })).toHaveAttribute("href", `/minha-conta/inscricoes/${id}/certificado`);

  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  await contexto.close();
});
