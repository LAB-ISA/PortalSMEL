import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { SESSAO_ADMIN, SESSAO_USUARIO } from "./sessoes";

// Páginas principais. Falha em problema de acessibilidade sério ou crítico (WCAG 2.1 A e AA).
const publicas = [
  "/",
  "/eventos",
  "/eventos/festival-de-verao-2027",
  "/eventos/festival-de-verao-2027/surf",
  "/projetos",
  "/noticias",
  "/calendario",
  "/resultados",
  "/resultados/copa-de-futsal-2026",
  "/entrar",
  "/esqueci-senha",
  "/confirmar-email?token=token-de-teste",
  "/redefinir-senha?token=token-de-teste",
  "/convite?token=token-de-teste",
  "/autorizacao?token=token-de-teste",
  "/admin/login",
];
const daConta = ["/minha-conta", "/minha-conta/inscricoes", "/minha-conta/documentos", "/minha-conta/dependentes", "/minha-conta/dados"];
const doPainel = [
  "/admin",
  "/admin/fotos",
  "/admin/redes",
  "/admin/noticias",
  "/admin/noticias/nova",
  "/admin/eventos/copa-de-futsal-2026",
  "/admin/eventos/copa-de-futsal-2026/resultados",
  "/admin/eventos/copa-de-futsal-2026/dados",
];

function testarPaginas(paginas: string[]) {
  for (const caminho of paginas) {
    test(`acessibilidade: ${caminho}`, async ({ page }) => {
      await page.goto(caminho);
      await page.waitForLoadState("networkidle");
      const resultado = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const graves = resultado.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      const resumo = graves.map((v) => `${v.id} (${v.impact}): ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
      expect(resumo, resumo.join("\n")).toEqual([]);
    });
  }
}

testarPaginas(publicas);
test.describe("conta", () => {
  test.use({ storageState: SESSAO_USUARIO });
  testarPaginas(daConta);
});
test.describe("painel", () => {
  test.use({ storageState: SESSAO_ADMIN });
  testarPaginas(doPainel);
});
