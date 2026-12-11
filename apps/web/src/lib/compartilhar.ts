import type { Metadata, MetadataRoute } from "next";

/** Prévia dos links no WhatsApp e nas redes (Open Graph), sitemap e robots. */

export const NOME_DO_SITE = "Esporte e Lazer Saquarema";
const LIMITE_DESCRICAO = 200;

/** Áreas que não interessam aos buscadores: logadas, de acesso e links pessoais. */
export const CAMINHOS_PRIVADOS = [
  "/admin",
  "/minha-conta",
  "/inscricao",
  "/arquivos/documentos",
  "/convite",
  "/autorizacao",
  "/entrar",
  "/confirmar-email",
  "/esqueci-senha",
  "/redefinir-senha",
  "/sessao-expirada",
];

function encurtar(texto: string): string {
  const limpo = texto.replace(/\s+/g, " ").trim();
  if (limpo.length <= LIMITE_DESCRICAO) return limpo;
  const corte = limpo.slice(0, LIMITE_DESCRICAO - 1);
  return `${corte.slice(0, corte.lastIndexOf(" ") > 0 ? corte.lastIndexOf(" ") : corte.length)}…`;
}

const absoluta = (origem: string, caminho: string) => (/^https?:\/\//.test(caminho) ? caminho : `${origem.replace(/\/+$/, "")}${caminho}`);

/** Metadados de uma página pública para a prévia do link: título, descrição curta, imagem e endereço absolutos. */
export function metadadosCompartilhar(
  pagina: { titulo: string; descricao: string; imagem: string; caminho: string; tipo?: "website" | "article" },
  origem: string,
): Metadata {
  const descricao = encurtar(pagina.descricao);
  const url = absoluta(origem, pagina.caminho);
  const imagem = absoluta(origem, pagina.imagem);
  return {
    title: pagina.titulo,
    description: descricao,
    alternates: { canonical: url },
    openGraph: {
      title: pagina.titulo,
      description: descricao,
      url,
      siteName: NOME_DO_SITE,
      locale: "pt_BR",
      type: pagina.tipo ?? "website",
      images: [{ url: imagem }],
    },
    twitter: { card: "summary_large_image", title: pagina.titulo, description: descricao, images: [imagem] },
  };
}

/** Endereços do sitemap: páginas fixas, eventos (com as modalidades), projetos e notícias publicados. */
export function urlsDoSitemap(
  origem: string,
  conteudo: {
    eventos: { slug: string; modalidades: { slug: string }[] }[];
    projetos: { slug: string }[];
    noticias: { slug: string; dataISO: string }[];
  },
): MetadataRoute.Sitemap {
  const url = (caminho: string) => absoluta(origem, caminho);
  return [
    ...["/", "/eventos", "/projetos", "/calendario", "/resultados", "/noticias"].map((c) => ({ url: url(c) })),
    ...conteudo.eventos.flatMap((e) => [{ url: url(`/eventos/${e.slug}`) }, ...e.modalidades.map((m) => ({ url: url(`/eventos/${e.slug}/${m.slug}`) }))]),
    ...conteudo.projetos.map((p) => ({ url: url(`/projetos/${p.slug}`) })),
    ...conteudo.noticias.map((n) => ({ url: url(`/noticias/${n.slug}`), lastModified: n.dataISO })),
  ];
}
