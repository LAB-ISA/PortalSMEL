import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const api = vi.fn();
vi.mock("./cliente", async () => {
  const real = await vi.importActual<typeof import("./cliente")>("./cliente");
  return { ...real, api: (...a: unknown[]) => api(...a) };
});

import { ErroApi } from "./cliente";
import { buscarMinhaMatricula, listarMatriculasDoProjeto, listarMinhasMatriculas } from "./matriculas";

describe("leituras de matrícula", () => {
  beforeEach(() => api.mockReset());

  it("lista e detalhe usam o token da pessoa", async () => {
    api.mockResolvedValue([]);
    await listarMinhasMatriculas("tok");
    expect(api).toHaveBeenCalledWith("/matriculas/minhas", { token: "tok" });
    api.mockResolvedValue({ id: "m1" });
    await expect(buscarMinhaMatricula("tok", "m1")).resolves.toEqual({ id: "m1" });
    expect(api).toHaveBeenLastCalledWith("/matriculas/minhas/m1", { token: "tok" });
  });

  it("matrícula de outra pessoa vira null; outros erros sobem", async () => {
    api.mockRejectedValueOnce(new ErroApi(404, "Não encontrada."));
    await expect(buscarMinhaMatricula("tok", "x")).resolves.toBeNull();
    api.mockRejectedValueOnce(new ErroApi(500, "Erro"));
    await expect(buscarMinhaMatricula("tok", "x")).rejects.toMatchObject({ status: 500 });
  });

  it("o slug do projeto vai escapado no caminho do painel", async () => {
    api.mockResolvedValue([]);
    await listarMatriculasDoProjeto("adm", "a/../b");
    expect(api).toHaveBeenCalledWith("/admin/projetos/a%2F..%2Fb/matriculas", { token: "adm" });
  });
});
