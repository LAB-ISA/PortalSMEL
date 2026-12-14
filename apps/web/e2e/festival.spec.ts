import { expect, test } from "@playwright/test";

const FESTIVAL = "/eventos/festival-de-verao-2027";

test.describe("Festival de Verão", () => {
  test("na lista do Festival, o cartão do aulão não mostra formato, categorias nem vagas", async ({ page }) => {
    await page.goto(FESTIVAL);
    // O cartão da lista de modalidades (a página também tem a agenda, com outro link para o aulão).
    const cartao = page.locator("#modalidades").getByRole("link").filter({ has: page.getByText("Crossfit Mitra", { exact: true }) });
    await expect(cartao).toContainText("Inscrições em breve");
    await expect(cartao).toContainText("Ver detalhes");
    await expect(cartao).not.toContainText("categorias");
    await expect(cartao.getByRole("list", { name: "Formato" })).toHaveCount(0);
  });

  test("o botão Aulões mostra só os aulões; Individual mostra só as competições", async ({ page }) => {
    await page.goto(FESTIVAL);
    const lista = page.locator("#modalidades");
    const filtros = lista.getByRole("group", { name: "Filtrar modalidades" });
    const cartao = (nome: string) => lista.getByRole("link").filter({ has: page.getByText(nome, { exact: true }) });

    await filtros.getByRole("button", { name: "Aulões" }).click();
    await expect(filtros.getByRole("button", { name: "Aulões" })).toHaveAttribute("aria-pressed", "true");
    await expect(cartao("Crossfit Mitra")).toBeVisible();
    await expect(cartao("Surf")).toHaveCount(0);

    await filtros.getByRole("button", { name: "Individual" }).click();
    await expect(cartao("Surf")).toBeVisible();
    await expect(cartao("Crossfit Mitra")).toHaveCount(0);
  });

  test("aulão só na programação: dia, hora e local, sem categorias, documentos nem inscrição", async ({ page }) => {
    await page.goto(`${FESTIVAL}/crossfit-mitra`);
    await expect(page.getByRole("heading", { level: 1, name: "Crossfit Mitra" })).toBeVisible();
    await expect(page.getByText("09/01").first()).toBeVisible();
    await expect(page.getByText("07h").first()).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Inscrições" })).toBeVisible();
    await expect(page.getByText("As inscrições e as vagas desta atividade ainda vão ser divulgadas.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Categorias" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Documentos exigidos" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Menores de idade" })).toHaveCount(0);
    await expect(page.getByText(/por inscrição/)).toHaveCount(0);
  });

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
});
