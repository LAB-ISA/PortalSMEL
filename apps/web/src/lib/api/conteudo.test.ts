import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheTag: () => {}, cacheLife: () => {} }));
const api = vi.fn();
vi.mock("./cliente", async () => {
  const real = await vi.importActual<typeof import("./cliente")>("./cliente");
  return { ...real, api: (...a: unknown[]) => api(...a) };
});

import { ErroApi } from "./cliente";
import {
  buscarEventoPorSlug,
  buscarFotosCapa,
  buscarModalidade,
  buscarNoticias,
  buscarRedes,
  buscarResultados,
} from "./conteudo";

describe("conteúdo público", () => {
  beforeEach(() => api.mockReset());

  it("buscarEventoPorSlug devolve null em 404", async () => {
    api.mockRejectedValueOnce(new ErroApi(404, "Evento não encontrado."));
    await expect(buscarEventoPorSlug("nao-existe")).resolves.toBeNull();
  });

  it("buscarEventoPorSlug relança em 500", async () => {
    api.mockRejectedValueOnce(new ErroApi(500, "Erro"));
    await expect(buscarEventoPorSlug("festival")).rejects.toBeInstanceOf(ErroApi);
  });

  it("buscarEventoPorSlug codifica o slug no caminho", async () => {
    api.mockResolvedValueOnce({ slug: "a/b", situacao: "em_breve", modalidades: [] });
    await buscarEventoPorSlug("a/b");
    expect(api).toHaveBeenCalledWith("/eventos/a%2Fb", { emCache: true });
  });

  it("buscarModalidade monta o caminho do evento e da modalidade", async () => {
    api.mockResolvedValueOnce({ situacao: "em_breve", categorias: [] });
    await buscarModalidade("festival-de-verao-2027", "futevolei");
    expect(api).toHaveBeenCalledWith("/eventos/festival-de-verao-2027/modalidades/futevolei", { emCache: true });
  });

  it("buscarNoticias chama /noticias", async () => {
    api.mockResolvedValueOnce([]);
    await expect(buscarNoticias()).resolves.toEqual([]);
    expect(api).toHaveBeenCalledWith("/noticias", { emCache: true });
  });

  it("buscarResultados passa o evento na query", async () => {
    api.mockResolvedValueOnce([]);
    await buscarResultados("copa de futsal");
    expect(api).toHaveBeenCalledWith("/resultados?evento=copa%20de%20futsal", { emCache: true });
  });

  it("buscarFotosCapa vira um mapa por chave", async () => {
    api.mockResolvedValueOnce([{ chave: "noticias", url: "/arquivos/publicos/a.webp", descricao: "Praia" }]);
    await expect(buscarFotosCapa()).resolves.toEqual({
      noticias: { chave: "noticias", url: "/arquivos/publicos/a.webp", descricao: "Praia" },
    });
  });

  it("buscarRedes devolve o que a API manda", async () => {
    api.mockResolvedValueOnce({ instagram: null });
    await expect(buscarRedes()).resolves.toEqual({ instagram: null });
  });
});
