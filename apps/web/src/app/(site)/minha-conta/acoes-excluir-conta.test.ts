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

import { ErroApi } from "@/lib/api/cliente";
import { excluirConta } from "./acoes";

const form = (campos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
};

beforeEach(() => {
  api.mockReset().mockResolvedValue({ message: "ok" });
  lerToken.mockReset().mockResolvedValue("tok");
  limparSessao.mockReset();
  redirect.mockClear();
});

describe("excluirConta", () => {
  it("pede a senha e a confirmação antes de chamar a API", async () => {
    await expect(excluirConta({}, form({ confirmo: "sim" }))).resolves.toMatchObject({ erros: { senha: expect.stringContaining("senha") } });
    await expect(excluirConta({}, form({ senha: "segredo123" }))).resolves.toMatchObject({ erros: { confirmo: expect.any(String) } });
    expect(api).not.toHaveBeenCalled();
    expect(limparSessao).not.toHaveBeenCalled();
  });

  it("exclui na API com o token, encerra a sessão e vai para a página de despedida", async () => {
    await expect(excluirConta({}, form({ senha: "segredo123", confirmo: "sim" }))).rejects.toThrow("redirect:/conta-excluida");
    expect(api).toHaveBeenCalledWith("/users/me/excluir", { metodo: "POST", token: "tok", corpo: { senha: "segredo123" } });
    expect(limparSessao).toHaveBeenCalledWith("usuario");
  });

  it("senha errada: avisa na tela, sem sair da sessão e sem devolver a senha digitada", async () => {
    api.mockRejectedValue(new ErroApi(401, "E-mail ou senha inválidos."));
    const r = await excluirConta({}, form({ senha: "errada", confirmo: "sim" }));
    expect(r.erros?.senha).toBe("Senha incorreta.");
    expect(r.valores).toBeUndefined();
    expect(limparSessao).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("conta bloqueada por tentativas: mostra o aviso da API", async () => {
    api.mockRejectedValue(new ErroApi(429, "Muitas tentativas. Tente de novo em alguns minutos."));
    const r = await excluirConta({}, form({ senha: "errada", confirmo: "sim" }));
    expect(r.erro).toContain("Muitas tentativas");
  });

  it("sessão vencida (401 sem ser a senha) manda renovar o login", async () => {
    api.mockRejectedValue(new ErroApi(401, "Unauthorized"));
    await expect(excluirConta({}, form({ senha: "segredo123", confirmo: "sim" }))).rejects.toThrow(/^redirect:\/sessao-expirada/);
    expect(limparSessao).not.toHaveBeenCalled();
  });
});
