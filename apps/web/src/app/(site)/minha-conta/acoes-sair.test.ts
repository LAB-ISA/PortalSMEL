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
}));
const redirect = vi.fn((url: string) => {
  throw new Error(`redirect:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { sair } from "./acoes";

beforeEach(() => {
  api.mockReset().mockResolvedValue(undefined);
  lerToken.mockReset().mockResolvedValue("tok");
  limparSessao.mockReset();
  redirect.mockClear();
});

describe("sair", () => {
  it("encerra a sessão na API antes de apagar o cookie", async () => {
    await expect(sair()).rejects.toThrow("redirect:/");
    expect(api).toHaveBeenCalledWith("/users/me/sair", { metodo: "POST", token: "tok" });
    expect(limparSessao).toHaveBeenCalledWith("usuario");
  });

  it("sai mesmo se a API falhar ou a sessão já tiver vencido", async () => {
    api.mockRejectedValueOnce(new Error("fora do ar"));
    await expect(sair()).rejects.toThrow("redirect:/");
    expect(limparSessao).toHaveBeenCalledWith("usuario");
  });

  it("sem cookie, não chama a API", async () => {
    lerToken.mockResolvedValueOnce(undefined);
    await expect(sair()).rejects.toThrow("redirect:/");
    expect(api).not.toHaveBeenCalled();
  });
});
