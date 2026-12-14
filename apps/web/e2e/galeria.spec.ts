import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { API } from "./contas";
import { SESSAO_ADMIN } from "./sessoes";

// Galeria de fotos: a Carla envia 2 fotos do surf pelo painel, o site mostra na página do Festival (com o visor) e na
// página de fotos filtrada; no fim as fotos saem pela API. Grava no banco: só no computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

const EVENTO = "festival-de-verao-2027";
const LEGENDA = "Teste galeria e2e";
const FOTO = readFileSync(path.join(__dirname, "../public/marca/ondas.png"));

function tokenAdmin(): string {
  const sessao = JSON.parse(readFileSync(SESSAO_ADMIN, "utf8")) as { cookies: { name: string; value: string }[] };
  return sessao.cookies.find((c) => c.name === "sessao_admin")!.value;
}

test.afterEach(async ({ request }) => {
  const headers = { Authorization: `Bearer ${tokenAdmin()}` };
  const eventos = (await (await request.get(`${API}/admin/eventos`, { headers })).json()) as { id: string; slug: string }[];
  const id = eventos.find((e) => e.slug === EVENTO)!.id;
  const { fotos } = (await (await request.get(`${API}/admin/eventos/${id}/fotos`, { headers })).json()) as {
    fotos: { id: string; legenda: string | null }[];
  };
  for (const f of fotos.filter((f) => f.legenda === LEGENDA)) {
    await request.delete(`${API}/admin/fotos-galeria/${f.id}`, { headers });
  }
});

test("a organização envia fotos e o site mostra na página do evento e na de fotos", async ({ page }) => {
  await page.goto(`/admin/eventos/${EVENTO}/fotos`);
  await page.getByLabel("Modalidade", { exact: true }).selectOption({ label: "Surf" });
  await page.getByLabel(/^Legenda/).fill(LEGENDA);
  await page.getByLabel("Fotos", { exact: true }).setInputFiles([
    { name: "surf-1.png", mimeType: "image/png", buffer: FOTO },
    { name: "surf-2.png", mimeType: "image/png", buffer: FOTO },
  ]);
  await page.getByRole("button", { name: "Enviar fotos" }).click();
  await expect(page.getByText("2 fotos enviadas.")).toBeVisible({ timeout: 30_000 });
  // A lista do painel já mostra as fotos novas, sem recarregar a página.
  await expect(page.locator("main").getByRole("img", { name: LEGENDA })).toHaveCount(2);

  // Página do Festival: a seção Fotos, com a legenda como texto alternativo, e o visor.
  await page.goto(`/eventos/${EVENTO}`);
  const secao = page.locator("#fotos");
  await expect(secao.getByRole("heading", { name: "Fotos" })).toBeVisible();
  await secao.getByRole("button", { name: LEGENDA }).first().click();
  const visor = page.getByRole("dialog", { name: "Foto ampliada" });
  await expect(visor.getByRole("img", { name: LEGENDA })).toBeVisible();
  await expect(visor.getByText(/^1 de \d+$/)).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(visor.getByText(/^2 de \d+$/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(visor).toBeHidden();

  // Página de fotos filtrada pelo surf.
  await page.goto(`/eventos/${EVENTO}/fotos?modalidade=surf`);
  await expect(page.getByRole("link", { name: /^Surf/ })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("button", { name: LEGENDA })).toHaveCount(2);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});
