import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const api = vi.fn();
vi.mock("./cliente", async () => {
  const real = await vi.importActual<typeof import("./cliente")>("./cliente");
  return { ...real, api: (...a: unknown[]) => api(...a) };
});

import { ErroApi } from "./cliente";
import { buscarAutorizacao, buscarConvite, buscarMinhaInscricao, listarMinhasInscricoes } from "./inscricoes";

describe("leituras de inscrição", () => {
  beforeEach(() => api.mockReset());

  it("lista e detalhe usam o token da pessoa", async () => {
    api.mockResolvedValue([]);
    await listarMinhasInscricoes("tok");
    expect(api).toHaveBeenCalledWith("/inscricoes/minhas", { token: "tok" });
    api.mockResolvedValue({ id: "i1" });
    await expect(buscarMinhaInscricao("tok", "i1")).resolves.toEqual({ id: "i1" });
    expect(api).toHaveBeenLastCalledWith("/inscricoes/minhas/i1", { token: "tok" });
  });

  it("detalhe de outra pessoa ou inexistente vira null; outros erros sobem", async () => {
    api.mockRejectedValueOnce(new ErroApi(404, "Não encontrada."));
    await expect(buscarMinhaInscricao("tok", "x")).resolves.toBeNull();
    api.mockRejectedValueOnce(new ErroApi(500, "Erro"));
    await expect(buscarMinhaInscricao("tok", "x")).rejects.toMatchObject({ status: 500 });
  });

  it("o código do link vai escapado no caminho", async () => {
    api.mockResolvedValue({ responsavel: "Marina" });
    await buscarConvite("a/../b");
    expect(api).toHaveBeenCalledWith("/convites/a%2F..%2Fb");
    await buscarAutorizacao("c?d");
    expect(api).toHaveBeenLastCalledWith("/autorizacoes/c%3Fd");
  });

  it("link inválido ou encerrado devolve o motivo em vez de quebrar a página", async () => {
    api.mockRejectedValueOnce(new ErroApi(404, "Link não encontrado."));
    await expect(buscarConvite("x")).resolves.toEqual({ indisponivel: "Link não encontrado." });
    api.mockRejectedValueOnce(new ErroApi(410, "Esta inscrição não aceita mais atletas."));
    await expect(buscarConvite("x")).resolves.toEqual({ indisponivel: "Esta inscrição não aceita mais atletas." });
    api.mockRejectedValueOnce(new ErroApi(404, "Link já usado."));
    await expect(buscarAutorizacao("x")).resolves.toEqual({ indisponivel: "Link já usado." });
    api.mockRejectedValueOnce(new ErroApi(503, "Fora do ar"));
    await expect(buscarConvite("x")).rejects.toMatchObject({ status: 503 });
  });
});
