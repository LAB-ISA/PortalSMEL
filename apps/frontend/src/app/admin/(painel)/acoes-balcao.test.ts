import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));
vi.mock("@/lib/api/sessao", () => ({ lerToken: async () => "tk" }));
const api = vi.fn();
vi.mock("@/lib/api/cliente", async () => {
  const real = await vi.importActual<typeof import("@/lib/api/cliente")>("@/lib/api/cliente");
  return { ...real, api: (...a: unknown[]) => api(...a) };
});

import { ErroApi } from "@/lib/api/cliente";
import { buscarPessoaBalcao, criarPessoaBalcao, enviarDocumentoBalcao, inscreverBalcao } from "./acoes-balcao";

const ID = "3f2b8c1e-1d2a-4b3c-8d4e-5f6a7b8c9d0e";
const CAT = "4a2b8c1e-1d2a-4b3c-8d4e-5f6a7b8c9d0e";
const PESSOA = { id: ID, nomeCompleto: "João da Silva", dataNascimento: "1980-01-02", email: null };
const form = (campos: Record<string, string | File>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.append(k, v);
  return f;
};

describe("ações do balcão", () => {
  beforeEach(() => api.mockReset());

  it("busca a pessoa pelo CPF só com os dígitos e devolve os dados dela", async () => {
    api.mockResolvedValueOnce(PESSOA);
    const r = await buscarPessoaBalcao({}, form({ cpf: "529.982.247-25" }));
    expect(api).toHaveBeenCalledWith("/admin/balcao/pessoa?cpf=52998224725", { token: "tk" });
    expect(r).toEqual({ ok: true, valores: { id: ID, nomeCompleto: "João da Silva", dataNascimento: "1980-01-02", email: "", cpf: "52998224725" } });
  });

  it("CPF inválido não chama a API; CPF sem conta pede o cadastro", async () => {
    expect((await buscarPessoaBalcao({}, form({ cpf: "123" }))).erros?.cpf).toBeDefined();
    expect(api).not.toHaveBeenCalled();
    api.mockRejectedValueOnce(new ErroApi(404, "Nenhuma conta com este CPF."));
    expect(await buscarPessoaBalcao({}, form({ cpf: "52998224725" }))).toEqual({ valores: { cpf: "52998224725", novaConta: "sim" } });
  });

  it("cria a conta sem e-mail e devolve a pessoa; com erro mostra o que foi digitado", async () => {
    api.mockResolvedValueOnce(PESSOA);
    const campos = { nomeCompleto: "João da Silva", cpf: "529.982.247-25", dataNascimento: "1980-01-02", email: "", telefone: "(22) 99999-0000" };
    const r = await criarPessoaBalcao({}, form(campos));
    expect(api).toHaveBeenCalledWith("/admin/balcao/pessoa", {
      metodo: "POST",
      token: "tk",
      corpo: { nomeCompleto: "João da Silva", cpf: "52998224725", dataNascimento: "1980-01-02", telefone: "22999990000" },
    });
    expect(r.ok).toBe(true);
    expect(r.valores?.id).toBe(ID);

    api.mockRejectedValueOnce(new ErroApi(409, "Já existe uma conta com este CPF."));
    const erro = await criarPessoaBalcao({}, form(campos));
    expect(erro.erro).toBe("Já existe uma conta com este CPF.");
    expect(erro.valores?.nomeCompleto).toBe("João da Silva");
  });

  it("não cria conta de menor de idade", async () => {
    const r = await criarPessoaBalcao({}, form({ nomeCompleto: "Ana Lima", cpf: "52998224725", dataNascimento: "2020-01-02", email: "" }));
    expect(r.erros?.dataNascimento).toBeDefined();
    expect(api).not.toHaveBeenCalled();
  });

  it("inscreve com as declarações e vai para os documentos", async () => {
    api.mockResolvedValueOnce({ id: CAT, protocolo: "FV-1", status: "pendente_documentos" });
    const campos = {
      evento: "festival-de-verao",
      usuarioId: ID,
      categoriaId: CAT,
      camiseta: "M",
      emergenciaNome: "Maria",
      emergenciaTelefone: "(22) 98888-0000",
      aceiteImagem: "on",
      aceiteRegulamento: "on",
      aceiteTermo: "on",
    };
    await expect(inscreverBalcao({}, form(campos))).rejects.toThrow(`redirect:/admin/eventos/festival-de-verao/balcao?inscricao=${CAT}`);
    expect(api).toHaveBeenCalledWith("/admin/balcao/inscricoes", {
      metodo: "POST",
      token: "tk",
      corpo: {
        usuarioId: ID,
        categoriaId: CAT,
        camiseta: "M",
        emergenciaNome: "Maria",
        emergenciaTelefone: "22988880000",
        aceiteImagem: true,
        aceiteRegulamento: true,
        aceiteTermo: true,
      },
    });
  });

  it("sem as declarações ou sem categoria não inscreve", async () => {
    const r = await inscreverBalcao({}, form({ evento: "festival-de-verao", usuarioId: ID, categoriaId: "" }));
    expect(r.erros).toEqual({ categoriaId: expect.any(String), aceiteRegulamento: expect.any(String), aceiteTermo: expect.any(String) });
    expect(api).not.toHaveBeenCalled();
  });

  it("envia o documento em nome do dono", async () => {
    api.mockResolvedValueOnce({});
    const arquivo = new File(["%PDF-1.4"], "rg.pdf", { type: "application/pdf" });
    const r = await enviarDocumentoBalcao({}, form({ id: ID, integranteId: CAT, tipoSlug: "rg", arquivo }));
    expect(r.ok).toBe(true);
    const [caminho, opcoes] = api.mock.calls[0];
    expect(caminho).toBe(`/admin/balcao/inscricoes/${ID}/integrantes/${CAT}/documentos/rg`);
    expect(opcoes.metodo).toBe("PUT");
    expect((opcoes.corpo as FormData).get("arquivo")).toBeInstanceOf(File);

    expect((await enviarDocumentoBalcao({}, form({ id: ID, integranteId: CAT, tipoSlug: "rg" }))).erro).toBeDefined();
  });
});
