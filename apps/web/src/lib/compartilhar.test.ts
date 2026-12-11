import { describe, expect, it } from "vitest";
import { CAMINHOS_PRIVADOS, metadadosCompartilhar, urlsDoSitemap } from "./compartilhar";

const ORIGEM = "https://esporte.saquarema.rj.gov.br";

describe("metadadosCompartilhar", () => {
  it("monta título, descrição, Open Graph e cartão do Twitter com a imagem absoluta", () => {
    const m = metadadosCompartilhar({ titulo: "Surf · Festival de Verão", descricao: "Ondas de Itaúna.", imagem: "/arquivos/publicos/a.webp", caminho: "/eventos/festival/surf" }, ORIGEM);
    expect(m).toEqual({
      title: "Surf · Festival de Verão",
      description: "Ondas de Itaúna.",
      alternates: { canonical: `${ORIGEM}/eventos/festival/surf` },
      openGraph: {
        title: "Surf · Festival de Verão",
        description: "Ondas de Itaúna.",
        url: `${ORIGEM}/eventos/festival/surf`,
        siteName: "Esporte e Lazer Saquarema",
        locale: "pt_BR",
        type: "website",
        images: [{ url: `${ORIGEM}/arquivos/publicos/a.webp` }],
      },
      twitter: { card: "summary_large_image", title: "Surf · Festival de Verão", description: "Ondas de Itaúna.", images: [`${ORIGEM}/arquivos/publicos/a.webp`] },
    });
  });

  it("encurta a descrição longa, mantém imagem já absoluta e aceita notícia como artigo", () => {
    const longa = "palavra ".repeat(60).trim();
    const m = metadadosCompartilhar({ titulo: "T", descricao: longa, imagem: "https://cdn.exemplo/x.jpg", caminho: "/noticias/x", tipo: "article" }, `${ORIGEM}/`);
    expect((m.description as string).length).toBeLessThanOrEqual(200);
    expect(m.description).toMatch(/…$/);
    expect(m.openGraph).toMatchObject({ type: "article", url: `${ORIGEM}/noticias/x`, images: [{ url: "https://cdn.exemplo/x.jpg" }] });
  });
});

describe("urlsDoSitemap", () => {
  it("lista as páginas fixas, eventos com modalidades, projetos e notícias", () => {
    const urls = urlsDoSitemap(ORIGEM, {
      eventos: [{ slug: "festival", modalidades: [{ slug: "surf" }] }],
      projetos: [{ slug: "escolinha" }],
      noticias: [{ slug: "abertura", dataISO: "2027-01-05" }],
    }).map((u) => u.url);
    expect(urls).toEqual([
      `${ORIGEM}/`,
      `${ORIGEM}/eventos`,
      `${ORIGEM}/projetos`,
      `${ORIGEM}/calendario`,
      `${ORIGEM}/resultados`,
      `${ORIGEM}/noticias`,
      `${ORIGEM}/eventos/festival`,
      `${ORIGEM}/eventos/festival/surf`,
      `${ORIGEM}/projetos/escolinha`,
      `${ORIGEM}/noticias/abertura`,
    ]);
  });

  it("não deixa área logada nem links pessoais para os buscadores", () => {
    for (const c of ["/admin", "/minha-conta", "/inscricao", "/arquivos/documentos", "/convite", "/autorizacao", "/entrar"]) {
      expect(CAMINHOS_PRIVADOS).toContain(c);
    }
  });
});
