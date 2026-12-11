import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const cabecalhosDoPedido = vi.fn<() => Promise<Headers>>();
vi.mock("next/headers", () => ({ headers: () => cabecalhosDoPedido() }));

import { api, ErroApi } from "./cliente";

function resposta(status: number, corpo?: unknown) {
  return new Response(corpo === undefined ? null : JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("api()", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv("API_URL", "http://api.teste/api");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    cabecalhosDoPedido.mockReset();
    cabecalhosDoPedido.mockRejectedValue(new Error("fora de um pedido"));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("monta a URL com API_URL e manda JSON", async () => {
    fetchMock.mockResolvedValueOnce(resposta(200, { ok: 1 }));

    const res = await api<{ ok: number }>("/users/login", { metodo: "POST", corpo: { email: "a@b.com" } });

    expect(res).toEqual({ ok: 1 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.teste/api/users/login");
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.body).toBe(JSON.stringify({ email: "a@b.com" }));
    expect(init.cache).toBe("no-store");
  });

  it("manda FormData sem content-type JSON", async () => {
    fetchMock.mockResolvedValueOnce(resposta(200, {}));
    const dados = new FormData();
    dados.set("x", "1");

    await api("/users/me/documentos/identidade", { metodo: "PUT", corpo: dados });

    const init = fetchMock.mock.calls[0][1];
    expect(init.body).toBe(dados);
    expect(init.headers["Content-Type"]).toBeUndefined();
  });

  it("inclui Bearer quando há token", async () => {
    fetchMock.mockResolvedValueOnce(resposta(200, {}));
    await api("/users/me", { token: "abc" });
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer abc");
  });

  it("204 devolve undefined", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(api("/users/me/dependentes/1", { metodo: "DELETE" })).resolves.toBeUndefined();
  });

  it("erro 413 vira ErroApi com status 413 e a mensagem da API", async () => {
    fetchMock.mockResolvedValueOnce(
      resposta(413, { statusCode: 413, message: "O arquivo excede o limite máximo permitido de 10 MB.", error: "x" }),
    );

    const erro = (await api("/users/me/documentos/identidade", { metodo: "PUT" }).catch((e: unknown) => e)) as ErroApi;

    expect(erro).toBeInstanceOf(ErroApi);
    expect(erro.status).toBe(413);
    expect(erro.message).toBe("O arquivo excede o limite máximo permitido de 10 MB.");
  });

  it("message em array é juntada", async () => {
    fetchMock.mockResolvedValueOnce(resposta(400, { statusCode: 400, message: ["Um.", "Dois."] }));
    await expect(api("/x")).rejects.toMatchObject({ message: "Um. Dois." });
  });

  it("preserva codigo EMAIL_NAO_CONFIRMADO", async () => {
    fetchMock.mockResolvedValueOnce(resposta(403, { statusCode: 403, message: "Confirme.", codigo: "EMAIL_NAO_CONFIRMADO" }));
    await expect(api("/users/login", { metodo: "POST" })).rejects.toMatchObject({
      status: 403,
      codigo: "EMAIL_NAO_CONFIRMADO",
    });
  });

  it("falha de rede vira ErroApi 503", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    await expect(api("/health")).rejects.toMatchObject({
      status: 503,
      message: "Não foi possível falar com o servidor. Tente de novo em instantes.",
    });
  });

  it("repassa o IP de quem abriu o site (último do X-Forwarded-For gravado pelo nginx)", async () => {
    cabecalhosDoPedido.mockResolvedValue(new Headers({ "x-forwarded-for": "10.0.0.9, 200.1.2.3" }));
    fetchMock.mockResolvedValueOnce(resposta(200, {}));
    await api("/users/login", { metodo: "POST", corpo: {} });
    expect(fetchMock.mock.calls[0][1].headers["X-Forwarded-For"]).toBe("200.1.2.3");
  });

  it("não repassa IP fora de um pedido, em chamada de cache nem com valor estranho", async () => {
    fetchMock.mockImplementation(async () => resposta(200, {}));
    await api("/health");
    cabecalhosDoPedido.mockResolvedValue(new Headers({ "x-forwarded-for": "200.1.2.3" }));
    await api("/eventos", { emCache: true });
    cabecalhosDoPedido.mockResolvedValue(new Headers({ "x-forwarded-for": "<script>" }));
    await api("/health");
    for (const chamada of fetchMock.mock.calls) expect(chamada[1].headers["X-Forwarded-For"]).toBeUndefined();
  });

  it("sem API_URL lança erro claro", async () => {
    vi.stubEnv("API_URL", "");
    await expect(api("/health")).rejects.toThrow("API_URL");
  });
});
