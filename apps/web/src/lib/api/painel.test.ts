import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheTag: () => {}, cacheLife: () => {} }));
const api = vi.fn();
vi.mock("./cliente", async () => {
  const real = await vi.importActual<typeof import("./cliente")>("./cliente");
  return { ...real, api: (...a: unknown[]) => api(...a) };
});

import { buscarEventoAdmin, buscarProjetoAdmin, listarEventosAdmin, listarResultadosAdmin } from "./painel";

describe("leituras do painel", () => {
  beforeEach(() => api.mockReset());

  it("listarEventosAdmin chama a rota do painel com o token", async () => {
    api.mockResolvedValueOnce([]);
    await listarEventosAdmin("tk");
    expect(api).toHaveBeenCalledWith("/admin/eventos", { token: "tk" });
  });

  it("buscarEventoAdmin acha o evento pelo slug na lista", async () => {
    api.mockResolvedValueOnce([{ slug: "copa" }, { slug: "festival" }]);
    await expect(buscarEventoAdmin("tk", "festival")).resolves.toEqual({ slug: "festival" });
  });

  it("buscarEventoAdmin devolve null para slug que não está na lista", async () => {
    api.mockResolvedValueOnce([{ slug: "copa" }]);
    await expect(buscarEventoAdmin("tk", "nao-existe")).resolves.toBeNull();
  });

  it("buscarProjetoAdmin devolve null para slug que não está na lista", async () => {
    api.mockResolvedValueOnce([{ slug: "escolinha" }]);
    await expect(buscarProjetoAdmin("tk", "outro")).resolves.toBeNull();
    expect(api).toHaveBeenCalledWith("/admin/projetos", { token: "tk" });
  });

  it("listarResultadosAdmin manda o slug com encodeURIComponent", async () => {
    api.mockResolvedValueOnce([]);
    await listarResultadosAdmin("tk", "copa de/futsal");
    expect(api).toHaveBeenCalledWith("/admin/resultados?evento=copa%20de%2Ffutsal", { token: "tk" });
  });
});
