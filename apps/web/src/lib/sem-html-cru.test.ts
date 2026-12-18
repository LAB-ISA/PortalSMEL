import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A CSP do site ainda libera scripts em linha (o cache de páginas do Next não convive com nonce; ver
 * docs/adr/0001-csp-sem-nonce.md). A proteção contra script injetado fica no React, que escapa todo texto. Este teste
 * trava as portas que passam por cima dele: HTML cru, eval e new Function só nos arquivos conferidos abaixo.
 */
const RAIZ = join(__dirname, "..");
const CONFERIDOS: Record<string, string> = {
  // SVG do QR gerado no servidor pelo pacote qrcode a partir do id da inscrição (sem texto de usuário).
  "app/(impressao)/minha-conta/inscricoes/[id]/comprovante/page.tsx": "dangerouslySetInnerHTML",
  // SVG do QR gerado no servidor a partir do endereço do próprio site e do slug do evento e da modalidade.
  "app/admin/(impressao)/qr-placar/[evento]/page.tsx": "dangerouslySetInnerHTML",
  // Script fixo da abertura animada (constante no próprio arquivo).
  "components/site/inicio/AberturaInicio.tsx": "dangerouslySetInnerHTML",
};
const PERIGOSOS = [/dangerouslySetInnerHTML/, /\.innerHTML\s*=/, /\.outerHTML\s*=/, /insertAdjacentHTML\(/, /\beval\(/, /new Function\(/, /document\.write\(/];

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) return arquivos(caminho);
    return /\.(ts|tsx)$/.test(nome) && !/\.test\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

describe("sem HTML cru no site", () => {
  it("só os arquivos conferidos usam HTML cru, eval ou new Function", () => {
    const achados = arquivos(RAIZ).flatMap((caminho) => {
      const rel = relative(RAIZ, caminho).replaceAll("\\", "/"); // no Windows o separador é a barra invertida
      const texto = readFileSync(caminho, "utf8");
      return PERIGOSOS.filter((p) => p.test(texto))
        .filter((p) => CONFERIDOS[rel] !== p.source)
        .map((p) => `${rel}: ${p.source}`);
    });
    expect(achados).toEqual([]);
  });
});
