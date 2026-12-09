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
const updateTag = vi.fn();
const refresh = vi.fn();
vi.mock("next/cache", () => ({ updateTag: (t: string) => updateTag(t), refresh: () => refresh() }));

import { ErroApi } from "@/lib/api/cliente";
import { acaoInscricao, enviarDocumentoIntegrante, incluirAtleta } from "./acoes-inscricao";

const form = (campos: Record<string, string | File>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
};

beforeEach(() => {
  api.mockReset().mockResolvedValue({});
  lerToken.mockReset().mockResolvedValue("tok");
  redirect.mockClear();
  updateTag.mockReset();
  refresh.mockReset();
});

describe("acaoInscricao", () => {
  it.each([
    ["novo-link", "/inscricoes/i1/convite", "POST", false],
    ["remover", "/inscricoes/i1/integrantes/g2", "DELETE", false],
    ["reenviar", "/inscricoes/i1/integrantes/g2/reenviar", "POST", false],
    ["cancelar", "/inscricoes/i1/cancelar", "POST", true],
    ["confirmar-vaga", "/inscricoes/i1/confirmar-vaga", "POST", true],
  ])("%s chama %s e atualiza a página", async (acao, caminho, metodo, mexeNasVagas) => {
    const r = await acaoInscricao({}, form({ acao, id: "i1", integranteId: "g2" }));
    expect(r.ok).toBe(true);
    expect(api).toHaveBeenCalledWith(caminho, { metodo, token: "tok" });
    expect(refresh).toHaveBeenCalled();
    expect(updateTag.mock.calls.length > 0).toBe(mexeNasVagas);
  });

  it("sair chama o endpoint próprio e redireciona para a lista", async () => {
    await expect(acaoInscricao({}, form({ acao: "sair", id: "i1" }))).rejects.toThrow("redirect:/minha-conta/inscricoes");
    expect(api).toHaveBeenCalledWith("/inscricoes/i1/sair", { metodo: "POST", token: "tok" });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("operação fora da lista não chama a API", async () => {
    await expect(acaoInscricao({}, form({ acao: "apagar-tudo", id: "i1" }))).resolves.toEqual({ erro: "Ação inválida." });
    expect(api).not.toHaveBeenCalled();
  });

  it("ids vão escapados no caminho", async () => {
    await acaoInscricao({}, form({ acao: "remover", id: "../x", integranteId: "a/b" }));
    expect(api).toHaveBeenCalledWith("/inscricoes/..%2Fx/integrantes/a%2Fb", { metodo: "DELETE", token: "tok" });
  });

  it("erro da API vira mensagem; sessão vencida volta para a inscrição depois do login", async () => {
    api.mockRejectedValueOnce(new ErroApi(409, "Esta inscrição não pode mais ser cancelada."));
    await expect(acaoInscricao({}, form({ acao: "cancelar", id: "i1" }))).resolves.toEqual({ erro: "Esta inscrição não pode mais ser cancelada." });
    api.mockRejectedValueOnce(new ErroApi(401, "Sessão expirada."));
    await expect(acaoInscricao({}, form({ acao: "cancelar", id: "i1" }))).rejects.toThrow(
      "redirect:/sessao-expirada?area=usuario&volta=%2Fminha-conta%2Finscricoes%2Fi1",
    );
  });
});

describe("enviarDocumentoIntegrante", () => {
  const arquivo = new File(["x"], "rg.pdf", { type: "application/pdf" });

  it("manda o arquivo no campo arquivo, para o integrante e o tipo", async () => {
    const r = await enviarDocumentoIntegrante({}, form({ id: "i1", integranteId: "g2", tipoSlug: "identidade", limiteBytes: "100", arquivo }));
    expect(r.ok).toBe(true);
    const [caminho, opcoes] = api.mock.calls[0];
    expect(caminho).toBe("/inscricoes/i1/integrantes/g2/documentos/identidade");
    expect(opcoes.metodo).toBe("PUT");
    expect(((opcoes.corpo as FormData).get("arquivo") as File).name).toBe("rg.pdf");
    expect(refresh).toHaveBeenCalled();
  });

  it("recusa tipo estranho, arquivo vazio e arquivo grande sem chamar a API", async () => {
    const base = { id: "i1", integranteId: "g2", limiteBytes: "100" };
    expect((await enviarDocumentoIntegrante({}, form({ ...base, tipoSlug: "../x", arquivo }))).erro).toBe("Tipo de documento inválido.");
    expect((await enviarDocumentoIntegrante({}, form({ ...base, tipoSlug: "rg", arquivo: new File([], "") }))).erro).toBe("Escolha um arquivo para enviar.");
    const grande = new File([new Uint8Array(101)], "rg.pdf");
    expect((await enviarDocumentoIntegrante({}, form({ ...base, tipoSlug: "rg", arquivo: grande }))).erro).toMatch(/limite/);
    expect(api).not.toHaveBeenCalled();
  });
});

describe("incluirAtleta", () => {
  it("inclui um dependente na inscrição", async () => {
    const r = await incluirAtleta({}, form({ id: "i1", tipo: "dependente", dependenteId: "d1", camiseta: "P" }));
    expect(r.ok).toBe(true);
    expect(api).toHaveBeenCalledWith("/inscricoes/i1/integrantes", { metodo: "POST", token: "tok", corpo: { tipo: "dependente", dependenteId: "d1", camiseta: "P" } });
    expect(refresh).toHaveBeenCalled();
  });

  it("menor com dado errado não chama a API e guarda o que foi digitado", async () => {
    const r = await incluirAtleta({}, form({ id: "i1", tipo: "menor", nome: "Júlia Pires", nascimento: "02/08/2011", cpf: "1", responsavelEmail: "p@email.com" }));
    expect(r).toMatchObject({ erro: "Júlia Pires: CPF inválido.", valores: { nome: "Júlia Pires", tipo: "menor" } });
    expect(api).not.toHaveBeenCalled();
  });
});
