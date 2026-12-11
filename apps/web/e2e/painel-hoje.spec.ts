import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { API, cancelarTudo, categoriaDoFestival, criarContaConfirmada, type ContaTeste } from "./contas";
import { SESSAO_ADMIN } from "./sessoes";

// Uma inscrição com documentos enviados aparece em "O que fazer hoje" e o link leva à análise. Grava no banco: só no
// computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

let atleta: ContaTeste | null = null;
test.afterEach(async ({ request }) => {
  if (atleta) await cancelarTudo(request, atleta);
  atleta = null;
});

test("o que fazer hoje mostra os documentos esperando análise com o link para a tela", async ({ page, request }) => {
  atleta = await criarContaConfirmada(request, "Atleta Hoje");
  const headers = { Authorization: `Bearer ${atleta.token}` };
  const categoriaId = await categoriaDoFestival(request, "surf", "surf-masculino-open");
  const criada = await request.post(`${API}/inscricoes`, {
    headers,
    data: { categoriaId, responsavelCompete: true, aceiteRegulamento: true, aceiteTermo: true, aceiteImagem: false, integrantes: [] },
  });
  expect(criada.ok(), await criada.text()).toBe(true);
  const { id } = (await criada.json()) as { id: string };
  const detalhe = (await (await request.get(`${API}/inscricoes/minhas/${id}`, { headers })).json()) as {
    integrantes: { id: string; documentos: { tipoSlug: string }[] }[];
  };
  const [integrante] = detalhe.integrantes;
  const envio = await request.put(`${API}/inscricoes/${id}/integrantes/${integrante.id}/documentos/${integrante.documentos[0].tipoSlug}`, {
    headers,
    multipart: { arquivo: { name: "doc.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF\n") } },
  });
  expect(envio.ok(), await envio.text()).toBe(true);

  await page.goto("/admin");
  const hoje = page.getByRole("region", { name: "O que fazer hoje" });
  await expect(hoje).toBeVisible();
  const linha = hoje.getByRole("link", { name: /documentos? esperando análise/ }).filter({ hasText: "Festival de Verão" });
  await expect(linha).toBeVisible();
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

  await linha.click();
  await expect(page).toHaveURL(/\/admin\/eventos\/festival-de-verao-2027\/inscricoes\?filtro=analise$/);
});
