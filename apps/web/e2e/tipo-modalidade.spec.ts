import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { API } from "./contas";
import { SESSAO_ADMIN } from "./sessoes";

// A organização marca uma modalidade como aulão no painel e ela passa para o filtro Aulões do site.
// Grava no banco: só no computador, e devolve a modalidade como competição no fim.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

const FESTIVAL = "festival-de-verao-2027";
const MODALIDADE = "altinha";

function tokenAdmin(): string {
  const sessao = JSON.parse(readFileSync(SESSAO_ADMIN, "utf8")) as { cookies: { name: string; value: string }[] };
  return sessao.cookies.find((c) => c.name === "sessao_admin")!.value;
}

test.afterEach(async ({ request }) => {
  const headers = { Authorization: `Bearer ${tokenAdmin()}` };
  const mods = (await (await request.get(`${API}/admin/modalidades?evento=${FESTIVAL}`, { headers })).json()) as { id: string; slug: string }[];
  const mod = mods.find((m) => m.slug === MODALIDADE)!;
  await request.patch(`${API}/admin/modalidades/${mod.id}`, { headers, data: { tipo: "competicao" } });
});

test("marcar como aulão no painel leva a modalidade para o filtro Aulões do site", async ({ page }) => {
  await page.goto(`/admin/eventos/${FESTIVAL}/modalidades/${MODALIDADE}`);
  const tipo = page.getByRole("group", { name: "Tipo" });
  await expect(tipo.getByRole("radio", { name: /Competição/ })).toBeChecked();
  await tipo.getByRole("radio", { name: /Aulão/ }).check();
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Modalidade salva" })).toBeVisible();

  await page.goto(`/admin/eventos/${FESTIVAL}/modalidades`);
  await expect(page.getByRole("article").filter({ hasText: "Altinha" }).getByText("Aulão", { exact: true })).toBeVisible();

  await page.goto(`/eventos/${FESTIVAL}`);
  const lista = page.locator("#modalidades");
  await lista.getByRole("group", { name: "Filtrar modalidades" }).getByRole("button", { name: "Aulões" }).click();
  await expect(lista.getByRole("link").filter({ has: page.getByText("Altinha", { exact: true }) })).toBeVisible();
});
