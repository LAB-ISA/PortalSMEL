import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const api = vi.fn();
vi.mock("@/lib/api/cliente", async () => {
  const real = await vi.importActual<typeof import("@/lib/api/cliente")>("@/lib/api/cliente");
  return { ...real, api: (...a: unknown[]) => api(...a) };
});
const lerToken = vi.fn();
vi.mock("@/lib/api/sessao", () => ({ lerToken: (...a: unknown[]) => lerToken(...a) }));
const redirect = vi.fn((url: string) => {
  throw new Error(`redirect:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));

import { ErroApi } from "@/lib/api/cliente";
import { LIMITE_ARQUIVOS_AUTORIZACAO } from "@/lib/inscricao";
import { autorizarMenor, cadastrarNaEquipe, entrarNaEquipe } from "./acoes-convite";

const form = (campos: Record<string, string | File>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
};

beforeEach(() => {
  api.mockReset();
  lerToken.mockReset();
  redirect.mockClear();
});

describe("entrarNaEquipe", () => {
  it("com sessão entra e vai para a inscrição", async () => {
    lerToken.mockResolvedValue("tok");
    api.mockResolvedValue({ inscricaoId: "i1" });
    await expect(entrarNaEquipe({}, form({ convite: "abc", camiseta: "G" }))).rejects.toThrow("redirect:/minha-conta/inscricoes/i1");
    expect(api).toHaveBeenCalledWith("/convites/abc/entrar", { metodo: "POST", token: "tok", corpo: { camiseta: "G" } });
  });

  it("sem sessão (ou vencida) vai ao login e volta para o link", async () => {
    lerToken.mockResolvedValue(undefined);
    await expect(entrarNaEquipe({}, form({ convite: "a b" }))).rejects.toThrow("redirect:/entrar?volta=%2Fconvite%3Ftoken%3Da%2520b");
    lerToken.mockResolvedValue("velho");
    api.mockRejectedValue(new ErroApi(401, "Sessão expirada."));
    await expect(entrarNaEquipe({}, form({ convite: "abc" }))).rejects.toThrow("redirect:/sessao-expirada?area=usuario&volta=%2Fconvite%3Ftoken%3Dabc");
  });

  it("recusa da API (equipe cheia, idade) volta como mensagem", async () => {
    lerToken.mockResolvedValue("tok");
    api.mockRejectedValue(new ErroApi(409, "A equipe já está completa."));
    await expect(entrarNaEquipe({}, form({ convite: "abc", camiseta: "" }))).resolves.toEqual({ erro: "A equipe já está completa." });
    expect(api).toHaveBeenCalledWith("/convites/abc/entrar", { metodo: "POST", token: "tok", corpo: {} });
  });
});

describe("cadastrarNaEquipe", () => {
  const ok = { convite: "abc", nome: "Rafa Lima", email: "rafa@email.com", cpf: "390.533.447-05", nascimento: "15/01/2000", senha: "segredo123", termos: "on", camiseta: "M" };

  it("cria a conta já na equipe", async () => {
    api.mockResolvedValue({ message: "Você está na equipe! Confirme o e-mail." });
    const r = await cadastrarNaEquipe({}, form(ok));
    expect(r).toEqual({ ok: true, email: "rafa@email.com", mensagem: "Você está na equipe! Confirme o e-mail." });
    expect(api).toHaveBeenCalledWith("/convites/abc/cadastro", {
      metodo: "POST",
      corpo: { nomeCompleto: "Rafa Lima", email: "rafa@email.com", cpf: "390.533.447-05", dataNascimento: "2000-01-15", senha: "segredo123", aceiteTermos: true, camiseta: "M" },
    });
  });

  it("valida antes de chamar a API e guarda o que foi digitado", async () => {
    const r = await cadastrarNaEquipe({}, form({ ...ok, termos: "", cpf: "1" }));
    expect(r.erros).toMatchObject({ termos: expect.any(String), cpf: expect.any(String) });
    expect(r.valores).toMatchObject({ nome: "Rafa Lima", camiseta: "M" });
    expect(api).not.toHaveBeenCalled();
  });
});

describe("autorizarMenor", () => {
  const ok = { link: "tk", nome: "Paula Pires", cpf: "529.982.247-25", parentesco: "Mãe", aceiteParticipacao: "on", aceiteRegulamento: "on", aceiteCondicao: "on", aceiteAtendimento: "on" };

  it("manda os dados e só os arquivos escolhidos, no campo de cada tipo", async () => {
    api.mockResolvedValue({ message: "Autorização registrada. Obrigado!" });
    const rg = new File(["x"], "rg.pdf", { type: "application/pdf" });
    const vazio = new File([], "", { type: "application/octet-stream" });
    const r = await autorizarMenor({}, form({ ...ok, arquivo_identidade: rg, arquivo_comprovante: vazio }));
    expect(r).toEqual({ ok: true, mensagem: "Autorização registrada. Obrigado!" });
    const [caminho, opcoes] = api.mock.calls[0];
    expect(caminho).toBe("/autorizacoes/tk");
    const corpo = opcoes.corpo as FormData;
    expect(corpo.get("aceiteAtendimento")).toBe("true");
    expect(corpo.get("cpf")).toBe("529.982.247-25");
    expect((corpo.get("arquivo_identidade") as File).name).toBe("rg.pdf");
    expect(corpo.has("arquivo_comprovante")).toBe(false);
  });

  it("sem todas as declarações ou com arquivos grandes demais não chama a API", async () => {
    await expect(autorizarMenor({}, form({ ...ok, aceiteCondicao: "" }))).resolves.toMatchObject({ erro: "Marque as quatro declarações para autorizar." });
    const grande = new File([new Uint8Array(LIMITE_ARQUIVOS_AUTORIZACAO + 1)], "rg.pdf", { type: "application/pdf" });
    const r = await autorizarMenor({}, form({ ...ok, arquivo_identidade: grande }));
    expect(r.erro).toMatch(/10 MB/);
    expect(api).not.toHaveBeenCalled();
  });

  it("CPF inválido e erro da API voltam como mensagem", async () => {
    await expect(autorizarMenor({}, form({ ...ok, cpf: "123" }))).resolves.toMatchObject({ erro: "Informe um CPF válido." });
    api.mockRejectedValue(new ErroApi(404, "Link já usado."));
    await expect(autorizarMenor({}, form(ok))).resolves.toMatchObject({ erro: "Link já usado." });
  });
});
