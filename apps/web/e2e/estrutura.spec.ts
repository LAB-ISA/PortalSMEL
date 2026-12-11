import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { SESSAO_ADMIN } from "./sessoes";

// Checklist de estrutura: a Carla adiciona um item, muda a situação, cria uma tarefa, marca como feita e apaga o que
// criou. Grava no banco: só no computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

test("adiciona item de material e tarefa, marca e apaga", async ({ page }) => {
  const sufixo = String(Date.now()).slice(-6);
  const item = `Toldo teste ${sufixo}`;
  const tarefa = `Ligar para o fornecedor ${sufixo}`;
  page.on("dialog", (d) => d.accept());

  await page.goto("/admin/eventos/corrida-de-saquarema-2027/estrutura");
  await expect(page.getByRole("heading", { level: 1, name: "Estrutura e material" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Camisas pedidas nas inscrições" })).toBeVisible();

  await page.locator("#novo-item-grupo").selectOption("tendas");
  await page.locator("#novo-item-nome").fill(item);
  await page.locator("#novo-item-quantidade").fill("12");
  await page.locator("#novo-item-fornecedor").fill("Secretaria de Obras");
  await page.getByRole("button", { name: "Adicionar item" }).click();
  await expect(page.getByRole("status")).toContainText(`${item} adicionado.`);
  const linha = page.getByRole("listitem").filter({ hasText: item });
  await expect(linha).toContainText("12 unidades");
  await expect(linha).toContainText("Pedir a: Secretaria de Obras");

  await linha.getByLabel(`Situação de ${item}`).selectOption("PEDIDO");
  await expect(page.getByRole("status")).toContainText(`${item}: pedido.`);

  await page.getByLabel("Nova tarefa").fill(tarefa);
  await page.getByLabel("Responsável").fill("Carla");
  await page.getByLabel("Prazo").fill("2027-01-10");
  await page.getByRole("button", { name: "Adicionar tarefa" }).click();
  await expect(page.getByRole("status")).toContainText("Tarefa adicionada.");
  const linhaTarefa = page.getByRole("listitem").filter({ hasText: tarefa });
  await expect(linhaTarefa).toContainText("Carla · até 10/01");
  await linhaTarefa.getByRole("checkbox").click();
  await expect(linhaTarefa.getByRole("checkbox")).toBeChecked();

  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

  // Recarregada, a página mostra o que foi salvo.
  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: item })).toContainText("Pedido");
  await expect(page.getByRole("listitem").filter({ hasText: tarefa }).getByRole("checkbox")).toBeChecked();

  await page.getByRole("button", { name: `Apagar ${item}` }).click();
  await expect(page.getByRole("status")).toContainText(`${item} apagado.`);
  await page.getByRole("button", { name: `Apagar a tarefa ${tarefa}` }).click();
  await expect(page.getByRole("status")).toContainText("Tarefa apagada.");
  await expect(page.getByRole("listitem").filter({ hasText: tarefa })).toHaveCount(0);
});
