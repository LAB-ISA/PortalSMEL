import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const api = vi.fn();
vi.mock("@/lib/api/cliente", async () => {
  const real = await vi.importActual<typeof import("@/lib/api/cliente")>("@/lib/api/cliente");
  return { ...real, api: (...a: unknown[]) => api(...a) };
});
const lerToken = vi.fn();
const limparSessao = vi.fn();
vi.mock("@/lib/api/sessao", () => ({
  lerToken: (...a: unknown[]) => lerToken(...a),
  limparSessao: (...a: unknown[]) => limparSessao(...a),
  limparAparelho: vi.fn(),
  gravarSessao: vi.fn(),
}));
const redirect = vi.fn((url: string) => {
  throw new Error(`redirect:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));

import { sairAdmin } from "./acoes";

beforeEach(() => {
  api.mockReset().mockResolvedValue(undefined);
  lerToken.mockReset().mockResolvedValue("tok-admin");
  limparSessao.mockReset();
});

describe("sairAdmin", () => {
  it("encerra a sessão do painel na API e apaga o cookie", async () => {
    await expect(sairAdmin()).rejects.toThrow("redirect:/entrar");
    expect(lerToken).toHaveBeenCalledWith("admin");
    expect(api).toHaveBeenCalledWith("/admin/auth/sair", { metodo: "POST", token: "tok-admin" });
    expect(limparSessao).toHaveBeenCalledWith("admin");
  });

  it("sai mesmo se a API falhar", async () => {
    api.mockRejectedValueOnce(new Error("fora do ar"));
    await expect(sairAdmin()).rejects.toThrow("redirect:/entrar");
    expect(limparSessao).toHaveBeenCalledWith("admin");
  });
});
