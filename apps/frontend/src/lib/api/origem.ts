import "server-only";
import { headers } from "next/headers";

/**
 * Endereço público do site (para links que saem da página, como o QR do comprovante). Usa `SITE_URL` quando definido;
 * senão, o host do próprio pedido.
 */
export async function origemDoSite(): Promise<string> {
  const configurado = process.env.SITE_URL?.trim();
  if (configurado) return configurado.replace(/\/+$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const protocolo = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${protocolo}://${host}`;
}
