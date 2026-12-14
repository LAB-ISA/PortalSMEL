import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { SESSAO_ADMIN } from "./sessoes";

// A Carla cria várias categorias de uma vez, usa "Duplicar" e baixa a planilha do evento. Grava no banco (e remove o
// que criou): só no computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

const EVENTO = "festival-de-verao-2027";

test("cria três categorias de uma vez, duplica uma existente e remove as de teste", async ({ page }) => {
  const sufixo = String(Date.now()).slice(-6);
  const nomes = [`Teste Lote A ${sufixo}`, `Teste Lote B ${sufixo}`, `Teste Lote C ${sufixo}`];
  page.on("dialog", (d) => d.accept());

  // Corrida do seed de exemplo: nenhum outro teste lê essas categorias (os testes rodam em paralelo).
  await page.goto("/admin/eventos/corrida-de-saquarema-2027/modalidades/corrida-5k/categorias");
  const formulario = page.locator("form").filter({ has: page.getByLabel("Nome", { exact: true }) });
  await page.getByLabel("Nome", { exact: true }).fill(nomes.join("\n"));
  await formulario.getByLabel(/^Vagas/).fill("5");
  await formulario.getByRole("button", { name: "Criar" }).click();
  await expect(page.getByText(`3 categorias criadas: ${nomes.join(", ")}.`)).toBeVisible();
  for (const nome of nomes) await expect(page.getByRole("heading", { level: 3, name: nome })).toBeVisible();

  // Repetir a lista não cria nada: o primeiro nome já existe.
  await page.getByLabel("Nome", { exact: true }).fill(`${nomes[0]}\nTeste Lote D ${sufixo}`);
  await formulario.getByRole("button", { name: "Criar" }).click();
  await expect(page.getByText(`Já existe a categoria "${nomes[0]}" nesta modalidade. Nenhuma categoria foi criada.`)).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: `Teste Lote D ${sufixo}` })).toHaveCount(0);

  // Duplicar preenche o formulário com os ajustes da categoria.
  await page.getByRole("button", { name: `Duplicar ${nomes[1]}` }).click();
  await expect(page.getByLabel("Nome", { exact: true })).toHaveValue(`${nomes[1]} (cópia)`);
  await expect(formulario.getByLabel(/^Vagas/)).toHaveValue("5");
  await expect(page.getByLabel("Nome", { exact: true })).toBeFocused();

  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

  for (const nome of nomes) {
    const cartao = page.locator("article").filter({ has: page.getByRole("heading", { level: 3, name: nome }) });
    await cartao.getByRole("button", { name: "Remover" }).click();
    await expect(page.getByRole("heading", { level: 3, name: nome })).toHaveCount(0);
  }
});

test("a planilha do evento inteiro vem com Modalidade e Categoria na frente", async ({ page }) => {
  await page.goto(`/admin/eventos/${EVENTO}/relatorios`);
  const link = page.getByRole("link", { name: "Baixar planilha do evento" });
  await expect(link).toBeVisible();
  const resposta = await page.request.get((await link.getAttribute("href"))!);
  expect(resposta.ok()).toBe(true);
  expect(resposta.headers()["content-disposition"]).toContain(`inscritos-${EVENTO}.csv`);
  const texto = (await resposta.text()).replace(/^﻿/, "");
  expect(texto.split("\r\n")[0]).toMatch(/^"Modalidade";"Categoria";"Protocolo";/);
});
