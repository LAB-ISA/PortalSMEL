import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { API, categoriaDoFestival } from "./contas";
import { gerarCpf, SESSAO_ADMIN } from "./sessoes";

// A Carla atende no balcão alguém sem conta e sem e-mail: cria a conta pelo CPF, inscreve no surf e envia os
// documentos em nome da pessoa. Grava no banco: só no computador.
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

let inscricaoId: string | null = null;
test.afterEach(async ({ request }) => {
  // Devolve a vaga (os testes não apagam nada do banco).
  if (inscricaoId) {
    await request.post(`${API}/admin/inscricoes/${inscricaoId}/cancelar`, {
      headers: { Authorization: `Bearer ${tokenAdmin()}` },
      data: { motivo: "Teste automático do balcão" },
    });
  }
  inscricaoId = null;
});

test("inscrição no balcão: conta nova sem e-mail, inscrição no surf e documentos enviados na hora", async ({ page, request }) => {
  const cpf = gerarCpf();
  const categoria = await categoriaDoFestival(request, "surf", "surf-masculino-open");
  await page.goto(`/admin/eventos/${EVENTO}/balcao`);
  await expect(page.getByRole("heading", { level: 1, name: "Inscrição no balcão" })).toBeVisible();
  await semProblemasDeAcessibilidade(page);

  // 1. CPF sem conta: abre o cadastro, com o CPF já preenchido.
  await page.getByLabel("CPF da pessoa").fill(cpf);
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page.getByText("Não há conta com este CPF.")).toBeVisible();
  await page.getByLabel("Nome completo").fill("João Balcão Teste");
  await page.getByLabel("Data de nascimento").fill("1985-03-10");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("João Balcão Teste")).toBeVisible();
  await expect(page.getByText("sem e-mail")).toBeVisible();

  // 2. Sem as declarações não inscreve; com elas, vai para os documentos.
  await page.getByLabel("Categoria").selectOption(categoria);
  await page.getByRole("button", { name: "Fazer a inscrição" }).click();
  await expect(page.getByText("A pessoa precisa declarar que leu e aceita o regulamento.")).toBeVisible();
  await page.getByLabel("Categoria").selectOption(categoria);
  await page.getByLabel("Que leu e aceita o regulamento da modalidade.").check();
  await page.getByLabel("Que aceita o termo de responsabilidade e está apta a competir.").check();
  await semProblemasDeAcessibilidade(page);
  await page.getByRole("button", { name: "Fazer a inscrição" }).click();
  await expect(page).toHaveURL(/\/balcao\?inscricao=/);
  inscricaoId = new URL(page.url()).searchParams.get("inscricao");
  await expect(page.getByText(/Inscrição feita: protocolo/)).toBeVisible();

  // 3. Envia cada documento pedido (PDF mínimo); o campo some depois do envio.
  const campos = page.getByLabel(/^Arquivo de /);
  const total = await campos.count();
  expect(total).toBeGreaterThan(0);
  for (let restam = total; restam > 0; restam--) {
    const campo = campos.first();
    await campo.setInputFiles({ name: "documento.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF\n") });
    await campo.locator("xpath=ancestor::form").getByRole("button", { name: "Enviar" }).click();
    await expect(campos).toHaveCount(restam - 1);
  }
  await expect(page.getByRole("status").getByText("Em análise")).toBeVisible();
  await expect(page.getByText("Feita no balcão por Carla Menezes")).toBeVisible();
  await semProblemasDeAcessibilidade(page);

  // A mesma pessoa, buscada de novo pelo CPF, já tem conta.
  await page.getByRole("link", { name: "Nova inscrição" }).click();
  await page.getByLabel("CPF da pessoa").fill(cpf);
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page.getByText("João Balcão Teste")).toBeVisible();
});
