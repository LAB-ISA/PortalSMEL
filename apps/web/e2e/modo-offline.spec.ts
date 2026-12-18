// Modo offline do Controle de Partidas (etapa 6): o celular perde o sinal no meio do jogo.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { API } from "./contas";
import { SESSAO_ADMIN } from "./sessoes";

test.use({ storageState: SESSAO_ADMIN });
const EVENTO = "corrida-de-saquarema-2027";
const P = process.env.PRINTS;

test("sem sinal: toques guardados, envio ao voltar, tela aberta sem internet e conflito com escolha do placar", async ({ page, context, request }, info) => {
  test.skip(info.project.name !== "computador");
  test.setTimeout(240_000);
  const s = String(Date.now()).slice(-6);
  const token = (JSON.parse(readFileSync(SESSAO_ADMIN, "utf8")) as { cookies: { name: string; value: string }[] }).cookies.find((c) => c.name === "sessao_admin")!.value;
  const headers = { Authorization: `Bearer ${token}` };
  const mods = (await (await request.get(`${API}/admin/modalidades?evento=${EVENTO}`, { headers })).json()) as { id: string }[];
  const cat = await request.post(`${API}/admin/modalidades/${mods[0].id}/categorias`, { headers, data: { nome: `Teste Offline ${s}`, genero: "livre", atletasMin: 1, atletasMax: 1, limiteVagas: 20 } });
  const id = ((await cat.json()) as { id: string }).id;
  try {
    const chave = `${API}/admin/categorias/${id}/chaveamento`;
    for (const n of ["Ana", "Bia", "Caio", "Davi"]) await request.post(`${chave}/participantes`, { headers, data: { nome: `${n} ${s}` } });
    expect((await request.post(`${chave}/sorteio`, { headers, data: { formato: "MATA_MATA" } })).ok()).toBe(true);
    const estadoServidor = async (partida: string) => {
      const c = (await (await request.get(chave, { headers })).json()) as { placares: Record<string, { a: number; b: number; finalizada?: boolean }>; registros: Record<string, { estado: string; versao: number }> };
      return { placar: c.placares[partida], registro: c.registros[partida] };
    };

    // A lista guarda as partidas no aparelho.
    await page.goto(`/admin/eventos/${EVENTO}/chaveamento/partidas?modalidade=${encodeURIComponent("Corrida 10 km")}`);
    await expect(page.getByText(/^· (\d+) de \1 partidas guardadas/)).toBeVisible({ timeout: 60_000 });
    const links = page.locator(`a[href*="/chaveamento/${id}/partidas/"]`);
    await expect(links).toHaveCount(2);
    const hrefs = await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
    const partida = (h: string) => h.split("/").pop()!;

    // 1) Sem sinal: iniciar e marcar pontos.
    await page.goto(hrefs[0]);
    await expect(page.getByRole("button", { name: "Iniciar partida" })).toBeVisible();
    await context.setOffline(true);
    await page.getByRole("button", { name: "Iniciar partida" }).click();
    await expect(page.getByText("Em andamento").first()).toBeVisible();
    const mais = page.getByRole("button", { name: /^\+1 ponto para / }).first();
    for (let i = 0; i < 3; i++) await mais.click();
    await expect(page.getByRole("status").filter({ hasText: /4 toques guardados/ })).toBeVisible();
    await expect(page.getByLabel(/^Placar de /).first()).toHaveText("3");
    if (P) await page.screenshot({ path: `${P}/e6-1-sem-sinal.png` });
    expect((await estadoServidor(partida(hrefs[0]))).registro).toBeUndefined();

    // O sinal volta: tudo sai na ordem.
    await context.setOffline(false);
    await expect(page.getByText("Tudo enviado")).toBeVisible({ timeout: 40_000 });
    await expect.poll(async () => (await estadoServidor(partida(hrefs[0]))).placar?.a, { timeout: 20_000 }).toBe(3);
    expect((await estadoServidor(partida(hrefs[0]))).registro.estado).toBe("em_andamento");
    await expect(page.getByText("Conectado").first()).toBeVisible({ timeout: 20_000 });

    // 2) A tela já aberta continua abrindo sem internet.
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("button", { name: /^\+1 ponto para / }).first()).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: /Sem internet/ })).toBeVisible();
    await context.setOffline(false);

    // 3) Conflito: outra pessoa mexeu na outra partida enquanto estava sem sinal. Fica o do aparelho.
    await page.goto(hrefs[1]);
    await expect(page.getByRole("button", { name: "Iniciar partida" })).toBeVisible();
    await context.setOffline(true);
    await page.getByRole("button", { name: "Iniciar partida" }).click();
    const lado = page.getByRole("button", { name: /^\+1 ponto para / });
    await lado.first().click();
    await lado.first().click();
    expect((await request.post(`${chave}/partidas/${partida(hrefs[1])}/acoes`, { headers, data: { acao: "iniciar", versao: 0 } })).ok()).toBe(true);
    await context.setOffline(false);
    await expect(page.getByText(/Conflito: esta partida mudou/)).toBeVisible({ timeout: 40_000 });
    await expect(page.getByText("Conflito para resolver").first()).toBeVisible();
    if (P) await page.screenshot({ path: `${P}/e6-2-conflito.png` });
    // Nada foi trocado sozinho.
    expect((await estadoServidor(partida(hrefs[1]))).placar?.a ?? 0).toBe(0);
    await page.getByRole("button", { name: "Usar o do aparelho" }).click();
    await expect(page.getByText("Tudo enviado")).toBeVisible({ timeout: 40_000 });
    await expect.poll(async () => (await estadoServidor(partida(hrefs[1]))).placar?.a, { timeout: 20_000 }).toBe(2);

    // 4) Conflito de novo, agora ficando com o do servidor.
    await page.goto(hrefs[1]);
    await context.setOffline(true);
    await page.getByRole("button", { name: /^\+1 ponto para / }).first().click();
    const v = (await estadoServidor(partida(hrefs[1]))).registro.versao;
    expect((await request.put(`${chave}/placares/${partida(hrefs[1])}`, { headers, data: { a: 2, b: 5, finalizada: false, versao: v } })).ok()).toBe(true);
    await context.setOffline(false);
    await expect(page.getByText(/Conflito: esta partida mudou/)).toBeVisible({ timeout: 40_000 });
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Usar o do servidor" }).click();
    await expect(page.getByText(/Conflito: esta partida mudou/)).toBeHidden();
    await expect(page.getByLabel(/^Placar de /).nth(1)).toHaveText("5", { timeout: 20_000 });
    expect((await estadoServidor(partida(hrefs[1]))).placar).toMatchObject({ a: 2, b: 5 });
  } finally {
    await request.delete(`${API}/admin/categorias/${id}`, { headers });
  }
});
