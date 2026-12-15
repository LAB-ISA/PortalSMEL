import { expect, test } from "@playwright/test";
import { SESSAO_ADMIN } from "./sessoes";

const DADOS = "/admin/eventos/corrida-de-saquarema-2027/dados";
const EVENTO = "/eventos/corrida-de-saquarema-2027";

/** A admin marca a abertura das inscrições do evento inteiro em Dados do evento, e o site mostra quando abre. */
test.describe("abertura das inscrições com hora marcada", () => {
  test.use({ storageState: SESSAO_ADMIN });
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
  });

  async function salvarAbertura(page: import("@playwright/test").Page, valor: string) {
    await page.goto(DADOS);
    await page.getByLabel("Inscrições abrem em").fill(valor);
    await page.getByRole("button", { name: /Salvar/ }).click();
    await expect(page.getByText("Dados do evento salvos.")).toBeVisible();
  }

  test.afterAll(async ({ browser }, info) => {
    if (info.project.name !== "computador") return;
    const page = await browser.newPage({ storageState: SESSAO_ADMIN });
    await salvarAbertura(page, "");
    await page.close();
  });

  test("abertura marcada aparece no topo do evento e nos cartões das modalidades", async ({ page }) => {
    await salvarAbertura(page, "2099-01-01T09:00");
    await expect(page.getByLabel("Inscrições abrem em")).toHaveValue("2099-01-01T09:00");

    await page.goto(EVENTO);
    await expect(page.getByText("abrem em 01/01 às 9h")).toBeVisible();
    await expect(page.getByText("Inscrições: abre em 01/01 às 9h").first()).toBeVisible();
  });
});
