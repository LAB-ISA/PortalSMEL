import type { MetadataRoute } from "next";
import { origemDoSite } from "@/lib/api/origem";
import { CAMINHOS_PRIVADOS } from "@/lib/compartilhar";

/** robots.txt: o site público fica aberto; áreas logadas e links pessoais, não. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const origem = await origemDoSite();
  return { rules: { userAgent: "*", allow: "/", disallow: CAMINHOS_PRIVADOS }, sitemap: `${origem}/sitemap.xml` };
}
