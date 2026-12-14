import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { API, cancelarTudo, criarContaConfirmada, inscricaoConfirmada, type ContaTeste } from "./contas";
import { SESSAO_ADMIN } from "./sessoes";

// WhatsApp só por botão: a gaveta da inscrição mostra "Chamar no WhatsApp" com o link wa.me e a mensagem pronta.
// Nada é enviado pelo sistema. Grava no banco: só no computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

const EVENTO = "festival-de-verao-2027";

function tokenAdmin(): string {
  const sessao = JSON.parse(readFileSync(SESSAO_ADMIN, "utf8")) as { cookies: { name: string; value: string }[] };
  return sessao.cookies.find((c) => c.name === "sessao_admin")!.value;
}

let atleta: ContaTeste | null = null;
test.afterEach(async ({ request }) => {
  if (atleta) await cancelarTudo(request, atleta);
  atleta = null;
});

test("gaveta da inscrição: botão do WhatsApp com a mensagem pronta; sem telefone, sem botão", async ({ page, request }) => {
  atleta = await criarContaConfirmada(request, "Atleta Whats");
  const { id, protocolo } = await inscricaoConfirmada(request, atleta, tokenAdmin(), "bodysurf", "bodysurf-masculino");

  // Sem telefone no cadastro: a gaveta não oferece o botão.
  await page.goto(`/admin/eventos/${EVENTO}/inscricoes?inscricao=${id}`);
  const gaveta = page.getByRole("dialog");
  await expect(gaveta).toContainText(protocolo);
  await expect(gaveta.getByRole("link", { name: /WhatsApp/ })).toHaveCount(0);

  // Com um celular válido, aparece e aponta para o wa.me com o número e a mensagem.
  const perfil = await request.patch(`${API}/users/me`, {
    headers: { Authorization: `Bearer ${atleta.token}` },
    data: { telefone: "(22) 99876-5432" },
  });
  expect(perfil.ok(), await perfil.text()).toBe(true);
  await page.reload();
  const botao = page.getByRole("dialog").getByRole("link", { name: /Chamar no WhatsApp/ });
  await expect(botao).toBeVisible();
  const href = new URL((await botao.getAttribute("href"))!);
  expect(href.origin).toBe("https://wa.me");
  expect(href.pathname).toBe("/5522998765432");
  const texto = href.searchParams.get("text")!;
  expect(texto).toContain(protocolo);
  expect(texto).toContain("Secretaria de Esporte e Lazer de Saquarema");
  await expect(botao).toHaveAttribute("target", "_blank");
  await expect(botao).toHaveAttribute("rel", /noopener/);

  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});
