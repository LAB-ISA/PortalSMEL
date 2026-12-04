import { expect, test } from "@playwright/test";

const FESTIVAL = "/eventos/festival-de-verao-2027";

test.describe("Festival de Verão", () => {
  test("página dedicada tem o visual do Festival", async ({ page }) => {
    await page.goto(FESTIVAL);
    await expect(page.locator(".tema-festival")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: /Inscrições abertas/ })).toBeVisible();
    await expect(page.locator('a[href*="/eventos/festival-de-verao-2027/"]').first()).toBeVisible();
  });

  test("abertura animada aparece ao entrar e pode ser pulada", async ({ browser }) => {
    const contexto = await browser.newContext({ reducedMotion: "no-preference" });
    const page = await contexto.newPage();
    await page.goto(FESTIVAL);
    const pular = page.getByRole("button", { name: /Pular/ });
    await expect(pular).toBeVisible();
    await pular.click();
    await expect(pular).toBeHidden();
    await contexto.close();
  });

  test("modalidade do Festival tem abertura própria ao entrar", async ({ browser }) => {
    const contexto = await browser.newContext({ reducedMotion: "no-preference" });
    const page = await contexto.newPage();
    await page.goto(`${FESTIVAL}/surf`);
    const abertura = page.locator("#abertura");
    await expect(abertura).toHaveAttribute("data-ativa", "");
    await expect(abertura.getByText("Surf")).toBeVisible();
    // Some sozinha depois de pouco mais de 2 segundos.
    await expect(abertura).not.toHaveAttribute("data-ativa", "", { timeout: 4000 });
    await contexto.close();
  });

  test("modalidade do Festival usa o topo do Festival", async ({ page }) => {
    await page.goto(`${FESTIVAL}/surf`);
    await expect(page.locator(".tema-festival")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Surf" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Categorias" })).toBeVisible();
  });

  test("inscrição individual vai até o fim", async ({ page }) => {
    await page.goto(`${FESTIVAL}/surf`);
    await page.locator('a[href^="/inscricao/surf/"]').first().click();
    await expect(page.getByRole("heading", { level: 1, name: /Inscrição|Lista de espera/ })).toBeVisible();

    const continuar = page.getByRole("button", { name: "Continuar" });
    // Seus dados → Documentos → Termo
    await continuar.click();
    await continuar.click();
    await expect(continuar).toBeDisabled();
    await page.getByLabel(/Li e aceito o regulamento/).check();
    await page.getByLabel("Li e aceito o termo de responsabilidade.").check();
    await continuar.click();
    await page.getByRole("button", { name: /Enviar inscrição|Entrar na lista de espera/ }).click();
    await expect(page.getByRole("heading", { name: /Inscrição enviada!|lista de espera/ })).toBeVisible();
  });
});
