import "server-only";
import { headers } from "next/headers";

/** Erro devolvido pela API (ou de rede), com a mensagem já pronta para mostrar na tela. */
export class ErroApi extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly codigo?: string,
  ) {
    super(message);
    this.name = "ErroApi";
  }
}

export type MetodoHttp = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export interface OpcoesApi {
  metodo?: MetodoHttp;
  corpo?: unknown;
  token?: string;
  /** Chamada feita dentro de "use cache" (conteúdo público): lá não dá para ler o pedido, então não repassa o IP. */
  emCache?: boolean;
}

const ERRO_REDE = "Não foi possível falar com o servidor. Tente de novo em instantes.";

/**
 * IP de quem abriu o site, lido do X-Forwarded-For que o nginx grava (ele sobrescreve o que o navegador mandar).
 * Vai para a API no mesmo cabeçalho: sem isso, todo pedido chega do IP do servidor do Next e o limite de tentativas
 * por IP da API vira um só para o site inteiro. A API só confia nesse cabeçalho atrás de proxy (TRUST_PROXY ou
 * produção). Fora de um pedido (testes, build) devolve undefined.
 */
export async function ipDoVisitante(): Promise<string | undefined> {
  try {
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",").at(-1)?.trim() || h.get("x-real-ip")?.trim();
    return ip && /^[0-9a-fA-F:.]{2,45}$/.test(ip) ? ip : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Chama a API do Nest a partir do servidor do Next. A base vem só de API_URL; o caminho é sempre fixo no código
 * (ids entram com encodeURIComponent), nunca texto livre do usuário.
 */
export async function api<T>(caminho: `/${string}`, opcoes: OpcoesApi = {}): Promise<T> {
  const base = process.env.API_URL?.replace(/\/+$/, "");
  if (!base) throw new Error("API_URL não configurada no front (ex.: http://localhost:3333/api).");

  const { metodo = "GET", corpo, token, emCache } = opcoes;
  const cabecalhos: Record<string, string> = { Accept: "application/json" };
  if (token) cabecalhos.Authorization = `Bearer ${token}`;
  const ip = emCache ? undefined : await ipDoVisitante();
  if (ip) cabecalhos["X-Forwarded-For"] = ip;

  let body: BodyInit | undefined;
  if (corpo instanceof FormData) {
    body = corpo;
  } else if (corpo !== undefined) {
    cabecalhos["Content-Type"] = "application/json";
    body = JSON.stringify(corpo);
  }

  let resposta: Response;
  try {
    resposta = await fetch(`${base}${caminho}`, { method: metodo, headers: cabecalhos, body, cache: "no-store" });
  } catch {
    throw new ErroApi(503, ERRO_REDE);
  }

  if (resposta.status === 204) return undefined as T;

  const texto = await resposta.text();
  const dados = texto ? safeJson(texto) : undefined;

  if (!resposta.ok) {
    const corpoErro = (dados ?? {}) as { message?: string | string[]; codigo?: string };
    const mensagem = Array.isArray(corpoErro.message)
      ? corpoErro.message.join(" ")
      : corpoErro.message || "Não foi possível concluir. Tente de novo.";
    throw new ErroApi(resposta.status, mensagem, corpoErro.codigo);
  }

  return dados as T;
}

function safeJson(texto: string): unknown {
  try {
    return JSON.parse(texto);
  } catch {
    return undefined;
  }
}
