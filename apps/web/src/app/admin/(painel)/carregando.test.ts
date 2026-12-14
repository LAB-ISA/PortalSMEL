import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";

/** Pastas com page.tsx abaixo de `raiz`. */
function paginas(raiz: string): string[] {
  const achadas: string[] = [];
  const andar = (pasta: string) => {
    if (existsSync(join(pasta, "page.tsx"))) achadas.push(pasta);
    for (const nome of readdirSync(pasta)) {
      const caminho = join(pasta, nome);
      if (statSync(caminho).isDirectory()) andar(caminho);
    }
  };
  andar(raiz);
  return achadas;
}

describe("carregando do painel", () => {
  // Com cacheComponents, trocar entre páginas irmãs só é instantâneo se a página nova tiver o próprio loading.tsx;
  // sem ele, o Next reclama no terminal ("encountered uncached data during prerendering or a navigation").
  test("toda página da área do evento tem o próprio loading.tsx", () => {
    const raiz = join(process.cwd(), "src/app/admin/(painel)/eventos/[evento]");
    const sem = paginas(raiz).filter((p) => !existsSync(join(p, "loading.tsx")));
    expect(sem.map((p) => relative(raiz, p) || ".")).toEqual([]);
  });
});
