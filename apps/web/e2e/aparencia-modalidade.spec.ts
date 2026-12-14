import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { API } from "./contas";
import { SESSAO_ADMIN } from "./sessoes";

// A organização troca a cor e o ícone da modalidade no painel e o site passa a usar os novos. Grava no banco: só no
// computador, e devolve a aparência original no fim.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

const FESTIVAL = "festival-de-verao-2027";
const MODALIDADE = "bodyboard";

type Visual = { id: string; cor: string; icone: string; pictograma: string | null };

function tokenAdmin(): string {
  const sessao = JSON.parse(readFileSync(SESSAO_ADMIN, "utf8")) as { cookies: { name: string; value: string }[] };
  return sessao.cookies.find((c) => c.name === "sessao_admin")!.value;
}

test("cor e ícone escolhidos no painel valem no site", async ({ page, request }) => {
  const publica = async () => (await (await request.get(`${API}/eventos/${FESTIVAL}/modalidades/${MODALIDADE}`)).json()) as Visual;
  const original = await publica();
  try {
    await page.goto(`/admin/eventos/${FESTIVAL}/modalidades/${MODALIDADE}`);
    await page.getByRole("group", { name: "Cor" }).getByRole("radio", { name: "Roxo" }).check({ force: true });
    await page.getByLabel("Ícone esportivo").selectOption("");
    await page.getByLabel("Ícone simples").selectOption("sol");
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Modalidade salva" })).toBeVisible();

    expect(await publica()).toMatchObject({ cor: "roxo", icone: "sol", pictograma: null });

    await page.reload();
    await expect(page.getByRole("group", { name: "Cor" }).getByRole("radio", { name: "Roxo" })).toBeChecked();
    await expect(page.getByLabel("Ícone simples")).toHaveValue("sol");
  } finally {
    await request.patch(`${API}/admin/modalidades/${original.id}`, {
      headers: { Authorization: `Bearer ${tokenAdmin()}` },
      data: { cor: original.cor, icone: original.icone, pictograma: original.pictograma },
    });
  }
});
