import { describe, expect, it } from "vitest";
import { politicaDeConteudo } from "./csp";

const diretiva = (csp: string, nome: string) => csp.split(";").map((d) => d.trim()).find((d) => d.startsWith(`${nome} `)) ?? "";

describe("politicaDeConteudo", () => {
  const prod = politicaDeConteudo({ desenvolvimento: false });

  it("só carrega scripts do próprio site e do VLibras (do jsdelivr, só o repositório oficial do governo)", () => {
    const s = diretiva(prod, "script-src");
    expect(s).toContain("'self'");
    expect(s).toContain("https://vlibras.gov.br");
    expect(s).toContain("https://cdn.jsdelivr.net/gh/spbgovbr-vlibras/");
    expect(s).not.toMatch(/cdn\.jsdelivr\.net(\s|\/npm|$)/);
    expect(s).not.toContain("'unsafe-eval'");
  });

  it("bloqueia script em atributo de evento (o <img onerror=...> injetado), mesmo com os scripts em linha liberados", () => {
    expect(diretiva(prod, "script-src-attr")).toBe("script-src-attr 'none'");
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

  it("em desenvolvimento libera o eval e o websocket do Next (e só lá)", () => {
    expect(diretiva(prod, "connect-src")).not.toContain("ws:");
    const dev = politicaDeConteudo({ desenvolvimento: true });
    expect(diretiva(dev, "script-src")).toContain("'unsafe-eval'");
    expect(diretiva(dev, "connect-src")).toContain("ws:");
  });
});
