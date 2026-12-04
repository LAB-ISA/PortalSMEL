import path from "node:path";
import { expect, test } from "@playwright/test";

test.describe("painel da organização", () => {
  test("login leva ao painel", async ({ page }) => {
    await page.goto("/admin/login");
    await expect(page.getByRole("img", { name: /Secretaria Municipal de Esporte e Lazer/ })).toBeVisible();
    await page.getByRole("button", { name: /Entrar/ }).click();
    await expect(page).toHaveURL("/admin");
  });

  test("fotos do site: recusa arquivo inválido e aceita foto com descrição", async ({ page }) => {
    await page.goto("/admin/fotos");
    await expect(page.getByRole("heading", { level: 1, name: "Fotos do site" })).toBeVisible();

    const cartao = page.locator("li").filter({ has: page.getByRole("heading", { level: 2 }) }).first();
    await cartao.getByRole("button", { name: "Trocar foto" }).click();

    const arquivo = cartao.getByLabel(/Foto \(JPG, PNG ou WebP/);
    await arquivo.setInputFiles({ name: "regulamento.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
    await expect(cartao.getByText("Envie uma foto em JPG, PNG ou WebP.")).toBeVisible();

    await arquivo.setInputFiles(path.join(__dirname, "../public/marca/ondas.png"));
    await expect(cartao.getByRole("img", { name: "Prévia da foto escolhida" })).toBeVisible();

    await cartao.getByRole("button", { name: "Usar esta foto" }).click();
    await expect(cartao.getByText("Descreva a foto para quem usa leitor de tela.")).toBeVisible();

    await cartao.getByLabel("Descrição da foto").fill("Ondas do mar de Saquarema");
    await cartao.getByRole("button", { name: "Usar esta foto" }).click();
    await expect(cartao.getByText("Pronta para enviar")).toBeVisible();
    await expect(page.getByText("1 foto pronta para enviar")).toBeVisible();

    await cartao.getByRole("button", { name: "Desfazer" }).click();
    await expect(page.getByText("Nenhuma foto trocada ainda")).toBeVisible();
  });
});
