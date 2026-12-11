import type { MetadataRoute } from "next";
import { buscarEventos, buscarNoticias, buscarProjetos } from "@/lib/api/conteudo";
import { origemDoSite } from "@/lib/api/origem";
import { urlsDoSitemap } from "@/lib/compartilhar";

/** sitemap.xml com o conteúdo publicado. Lê os cabeçalhos (origem), então não roda no build. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origem = await origemDoSite();
  const [eventos, projetos, noticias] = await Promise.all([buscarEventos(), buscarProjetos(), buscarNoticias()]);
  return urlsDoSitemap(origem, { eventos, projetos, noticias });
}
