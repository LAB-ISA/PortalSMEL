import "server-only";
import type { RespostaBusca } from "@festival-de-verao/shared-types";
import { api } from "./cliente";

/**
 * Busca do site. Sem cache de propósito: cada termo é diferente, e sem cache o IP de quem buscou vai para a API
 * (o limite de pedidos por minuto vale por pessoa, não para o site inteiro).
 */
export function buscarNoSite(termo: string): Promise<RespostaBusca> {
  return api<RespostaBusca>(`/busca?q=${encodeURIComponent(termo)}`);
}
