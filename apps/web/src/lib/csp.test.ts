import { describe, expect, it } from "vitest";
import { politicaDeConteudo } from "./csp";

const diretiva = (csp: string, nome: string) => csp.split(";").map((d) => d.trim()).find((d) => d.startsWith(`${nome} `)) ?? "";

describe("politicaDeConteudo", () => {
  const prod = politicaDeConteudo({ desenvolvimento: false });

  it("só carrega scripts do próprio site e do VLibras (nada de CDN de terceiros)", () => {
    const s = diretiva(prod, "script-src");
    expect(s).toContain("'self'");
    expect(s).toContain("https://vlibras.gov.br");
    expect(s).not.toContain("jsdelivr");
    expect(s).not.toContain("'unsafe-eval'");
  });

  it("formulários só enviam para o próprio site e ninguém emoldura o site", () => {
    expect(diretiva(prod, "form-action")).toBe("form-action 'self'");
    expect(diretiva(prod, "frame-ancestors")).toBe("frame-ancestors 'self'");
    expect(diretiva(prod, "object-src")).toBe("object-src 'none'");
    expect(diretiva(prod, "base-uri")).toBe("base-uri 'self'");
  });

  it("libera o que o VLibras usa: iframe do avatar e as APIs de tradução e dicionário", () => {
    expect(diretiva(prod, "frame-src")).toContain("https://vlibras.gov.br");
    expect(diretiva(prod, "connect-src")).toContain("https://*.vlibras.gov.br");
  });

  it("em produção força HTTPS; em desenvolvimento libera o eval e o websocket do Next", () => {
    expect(prod).toContain("upgrade-insecure-requests");
    const dev = politicaDeConteudo({ desenvolvimento: true });
    expect(dev).not.toContain("upgrade-insecure-requests");
    expect(diretiva(dev, "script-src")).toContain("'unsafe-eval'");
    expect(diretiva(dev, "connect-src")).toContain("ws:");
  });
});
