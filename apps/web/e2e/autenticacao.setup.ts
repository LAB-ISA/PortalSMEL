import { expect, test as setup } from "@playwright/test";
import { codigoDoEmail } from "./contas";
import { CARLA, MARINA, SESSAO_ADMIN, SESSAO_USUARIO } from "./sessoes";

setup("entra como Marina (cidadã)", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(MARINA.email);
  await page.getByLabel("Senha", { exact: true }).fill(MARINA.senha);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL("/minha-conta");
  await page.context().storageState({ path: SESSAO_USUARIO });
});

setup("entra como Carla (painel pelo login único, com o código do e-mail)", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(CARLA.email);
  await page.getByLabel("Senha", { exact: true }).fill(CARLA.senha);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  // Navegador novo: o painel pede o código do e-mail. A sessão gravada leva o aparelho lembrado junto.
  await expect(page).toHaveURL("/entrar/codigo");
  await page.getByLabel("Código").fill(await codigoDoEmail(CARLA.email));
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL("/admin");
  await page.context().storageState({ path: SESSAO_ADMIN });
});
