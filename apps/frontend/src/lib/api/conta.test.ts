import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const lerToken = vi.fn();
vi.mock("./sessao", () => ({ lerToken: (...a: unknown[]) => lerToken(...a) }));
const redirect = vi.fn((url: string) => {
  throw new Error(`redirect:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-caminho-atual": "/minha-conta/dados" }) }));
const api = vi.fn();
vi.mock("./cliente", async () => {
  const real = await vi.importActual<typeof import("./cliente")>("./cliente");
  return { ...real, api: (...a: unknown[]) => api(...a) };
});

import { ErroApi } from "./cliente";
import { exigirUsuario, usuarioAtual } from "./conta";

describe("usuarioAtual / exigirUsuario", () => {
  beforeEach(() => {
    lerToken.mockReset();
    api.mockReset();
    redirect.mockClear();
  });

  it("sem cookie devolve null sem chamar a API", async () => {
    lerToken.mockResolvedValueOnce(undefined);
    await expect(usuarioAtual()).resolves.toBeNull();
    expect(api).not.toHaveBeenCalled();
  });

  it("com 401 devolve null", async () => {
    lerToken.mockResolvedValueOnce("vencido");
    api.mockRejectedValueOnce(new ErroApi(401, "Sessão inválida."));
    await expect(usuarioAtual()).resolves.toBeNull();
  });

  it("com 500 relança", async () => {
    lerToken.mockResolvedValueOnce("tok");
    api.mockRejectedValueOnce(new ErroApi(500, "Erro"));
    await expect(usuarioAtual()).rejects.toMatchObject({ status: 500 });
  });

  it("com sessão válida chama /users/me com o token", async () => {
    lerToken.mockResolvedValueOnce("tok");
    api.mockResolvedValueOnce({ id: "u1" });
    await expect(usuarioAtual()).resolves.toEqual({ id: "u1" });
    expect(api).toHaveBeenCalledWith("/users/me", { token: "tok" });
  });

  it("exigirUsuario sem usuário manda limpar a sessão, guardando a página pedida", async () => {
    lerToken.mockResolvedValue(undefined);
    await expect(exigirUsuario()).rejects.toThrow("redirect:");
    expect(redirect).toHaveBeenCalledWith("/sessao-expirada?area=usuario&volta=%2Fminha-conta%2Fdados");
  });

  it("exigirUsuario com cookie vencido (API responde 401) também limpa a sessão", async () => {
    lerToken.mockResolvedValue("token-vencido");
    api.mockRejectedValue(new ErroApi(401, "Sessão expirada."));
    await expect(exigirUsuario()).rejects.toThrow("redirect:");
    expect(redirect).toHaveBeenCalledWith("/sessao-expirada?area=usuario&volta=%2Fminha-conta%2Fdados");
  });
});
