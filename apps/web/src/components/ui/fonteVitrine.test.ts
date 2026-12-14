import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, test } from "vitest";

/**
 * Regra da letra do Festival: a Lilita (fonte de vitrine) só nos destaques dele. Este teste varre o src e falha se
 * a fonte aparecer fora da lista abaixo, para a regra não se perder com o tempo. Para liberar um lugar novo,
 * ele tem de ser vitrine do Festival e texto grande (ver components/ui/fonteVitrine.ts).
 */
const PERMITIDOS = [
  "app/globals.css", // a classe .fonte-vitrine
  "components/ui/fonteVitrine.ts", // carrega a fonte
  "components/site/eventos/PaginaFestival.tsx", // topo e títulos grandes da página do Festival
  "components/site/inicio/FaixaModalidades.tsx", // faixa de modalidades da página do Festival
  "components/site/eventos/TopoFestival.tsx", // título do topo da modalidade e da inscrição
  "app/(site)/eventos/[evento]/[modalidade]/page.tsx", // nome da modalidade na abertura
  "components/site/calendario/CarrosselEventosMes.tsx", // slide do Festival no carrossel do Calendário
  "components/site/inicio/CarrosselDestaque.tsx", // slide do Festival no carrossel da home
];

const USO = /lilita|fonte-vitrine|fonteVitrine/i;
const raiz = join(__dirname, "..", "..");

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) return arquivos(caminho);
    return /\.(tsx?|css)$/.test(nome) && !/\.test\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

describe("letra de vitrine do Festival (Lilita)", () => {
  const usos = arquivos(raiz)
    .filter((f) => USO.test(readFileSync(f, "utf8")))
    .map((f) => relative(raiz, f).split(sep).join("/"));

  test("só aparece nos arquivos permitidos", () => {
    expect(usos.filter((f) => !PERMITIDOS.includes(f))).toEqual([]);
  });

  test("a lista de permitidos não tem arquivo que nem usa mais a fonte", () => {
    expect(PERMITIDOS.filter((f) => !usos.includes(f))).toEqual([]);
  });

  test("o layout raiz não carrega a Lilita para o site todo", () => {
    expect(readFileSync(join(raiz, "app/layout.tsx"), "utf8")).not.toMatch(/Lilita_One|--font-lilita/);
  });

  test("a classe .titulo dentro do Festival não volta a trocar a letra", () => {
    expect(readFileSync(join(raiz, "app/globals.css"), "utf8")).not.toMatch(/\.tema-festival\s+\.titulo/);
  });
});
