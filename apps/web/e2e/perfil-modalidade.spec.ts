import path from "node:path";
import { readFileSync } from "node:fs";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { API } from "./contas";
import { SESSAO_ADMIN } from "./sessoes";

// Perfil da modalidade no painel: categorias e vagas numa aba dele, e a foto de capa trocada ali e vista no site.
// Grava no banco (a foto do SUP) e desfaz no fim: só no computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

const EVENTO = "festival-de-verao-2027";
const BASE = `/admin/eventos/${EVENTO}`;

function tokenAdmin(): string {
  const sessao = JSON.parse(readFileSync(SESSAO_ADMIN, "utf8")) as { cookies: { name: string; value: string }[] };
  return sessao.cookies.find((c) => c.name === "sessao_admin")!.value;
}

/** Tira a foto do SUP pela API. Só o teste da foto chama: os testes rodam em paralelo. */
async function tirarFotoDoSup(request: APIRequestContext) {
  const headers = { Authorization: `Bearer ${tokenAdmin()}` };
  const mods = (await (await request.get(`${API}/admin/modalidades?evento=${EVENTO}`, { headers })).json()) as { id: string; slug: string }[];
  const sup = mods.find((m) => m.slug === "sup");
  if (sup) await request.delete(`${API}/admin/modalidades/${sup.id}/imagem`, { headers });
}

test("categorias e vagas ficam dentro da modalidade; o endereço antigo leva para lá e o menu do evento não tem mais a aba", async ({ page }) => {
  await page.goto(`${BASE}/categorias/sup`);
  await expect(page).toHaveURL(`${BASE}/modalidades/sup/categorias`);
  const abas = page.getByRole("navigation", { name: "Perfil de SUP" });
  await expect(abas.getByRole("link", { name: "Categorias e vagas" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 3, name: "Masculina Amador" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Categorias e vagas", exact: true })).toHaveCount(1);

  await page.goto(`${BASE}/categorias`);
  await expect(page).toHaveURL(`${BASE}/modalidades`);
  await page.getByRole("article").filter({ hasText: "SUP" }).getByRole("link", { name: "Categorias e vagas" }).click();
  await expect(page).toHaveURL(`${BASE}/modalidades/sup/categorias`);
});

test("foto de capa da modalidade: troca no perfil, aparece no site e volta à padrão", async ({ page, request }) => {
  await tirarFotoDoSup(request); // sobra de uma execução que parou no meio
  try {
    await fotoDoSup(page);
  } finally {
    await tirarFotoDoSup(request);
  }
});

async function fotoDoSup(page: Page) {
  await page.goto(`${BASE}/modalidades/sup`);
  await expect(page.getByRole("navigation", { name: "Perfil de SUP" }).getByRole("link", { name: "Dados e foto" })).toHaveAttribute("aria-current", "page");
  const capa = page.getByRole("region", { name: "Foto de capa" });
  await expect(capa.getByText("Sem foto")).toBeVisible();

  await capa.getByRole("button", { name: "Trocar foto" }).click();
  await capa.getByLabel(/Foto \(JPG, PNG ou WebP/).setInputFiles(path.join(__dirname, "../public/marca/ondas.png"));
  await capa.getByLabel("Descrição da foto").fill("Atletas de SUP na lagoa");
  await capa.getByRole("button", { name: "Enviar foto" }).click();
  await expect(capa.getByRole("status")).toContainText("Foto trocada");
  await expect(capa.getByRole("button", { name: "Voltar à foto padrão" })).toBeVisible();

  // O cartão do SUP no site passa a usar a foto enviada (servida pelo próprio site).
  await page.goto(`/eventos/${EVENTO}`);
  const cartao = page.locator("#modalidades").getByRole("link").filter({ has: page.getByText("SUP", { exact: true }) });
  await expect(cartao.locator('img[src*="arquivos%2Fpublicos"], img[src*="/arquivos/publicos/"]')).toBeAttached();

  await page.goto(`${BASE}/modalidades/sup`);
  await capa.getByRole("button", { name: "Voltar à foto padrão" }).click();
  await expect(capa.getByRole("status")).toContainText("voltou para a foto padrão");
  await page.reload();
  await expect(capa.getByText("Sem foto")).toBeVisible();
}
