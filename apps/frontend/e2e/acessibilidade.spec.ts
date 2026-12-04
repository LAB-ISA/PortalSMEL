import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Páginas principais. Falha em problema de acessibilidade sério ou crítico (WCAG 2.1 A e AA).
const paginas = [
  "/",
  "/eventos",
  "/eventos/festival-de-verao-2027",
  "/eventos/festival-de-verao-2027/surf",
  "/projetos",
  "/noticias",
  "/calendario",
  "/resultados",
  "/resultados/copa-de-futsal-2026",
  "/minha-conta",
  "/minha-conta/inscricoes",
  "/minha-conta/documentos",
  "/minha-conta/dados",
  "/admin/login",
  "/admin",
  "/admin/fotos",
  "/admin/resultados",
  "/admin/redes",
  "/admin/resultados/copa-de-futsal-2026",
];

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
