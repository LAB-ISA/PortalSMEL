import "server-only";
import { headers } from "next/headers";

/**
 * Endereço público do site (para links que saem da página, como o QR do comprovante e a prévia ao compartilhar).
 * Usa `SITE_URL`. Em produção ele é obrigatório: o host do pedido (e o X-Forwarded-Host) vem do navegador e pode ser
 * forjado, o que poria o domínio de um golpista no QR. Só em desenvolvimento cai no host do próprio pedido.
 */
export async function origemDoSite(): Promise<string> {
  // Lê os cabeçalhos sempre, mesmo com SITE_URL: isso deixa a rota dinâmica (sitemap, robots), e nada busca a API no build.
  const h = await headers();
  const configurado = process.env.SITE_URL?.trim();
  if (configurado) return configurado.replace(/\/+$/, "");
  if (process.env.NODE_ENV === "production") {
    throw new Error("SITE_URL não configurado no apps/web/.env (ex.: https://esporte.saquarema.rj.gov.br).");
  }
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const protocolo = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${protocolo}://${host}`;
}
