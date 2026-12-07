import "server-only";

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
}

const ERRO_REDE = "Não foi possível falar com o servidor. Tente de novo em instantes.";

/**
 * Chama a API do Nest a partir do servidor do Next. A base vem só de API_URL; o caminho é sempre fixo no código
 * (ids entram com encodeURIComponent), nunca texto livre do usuário.
 */
export async function api<T>(caminho: `/${string}`, opcoes: OpcoesApi = {}): Promise<T> {
  const base = process.env.API_URL?.replace(/\/+$/, "");
  if (!base) throw new Error("API_URL não configurada no front (ex.: http://localhost:3333/api).");

  const { metodo = "GET", corpo, token } = opcoes;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (corpo instanceof FormData) {
    body = corpo;
  } else if (corpo !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(corpo);
  }

  let resposta: Response;
  try {
    resposta = await fetch(`${base}${caminho}`, { method: metodo, headers, body, cache: "no-store" });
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
