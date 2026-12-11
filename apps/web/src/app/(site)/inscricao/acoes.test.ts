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
vi.mock("next/cache", () => ({ updateTag: (t: string) => updateTag(t) }));

import { ErroApi } from "@/lib/api/cliente";
import { rascunhoVazio } from "@/lib/inscricao";
import { inscrever } from "./acoes";

const CATEGORIA = { id: "3f2b8c1e-1d2a-4b3c-8d4e-5f6a7b8c9d0e", atletasMin: 2, atletasMax: 2 };

function formulario(rascunho: object, categoria: object = CATEGORIA, volta = "/inscricao/canoa/cat-1") {
  const f = new FormData();
  f.set("rascunho", JSON.stringify(rascunho));
  f.set("categoria", JSON.stringify(categoria));
  f.set("volta", volta);
  return f;
}

const valido = { ...rascunhoVazio(), compete: true, aceiteRegulamento: true, aceiteTermo: true };

describe("inscrever", () => {
  beforeEach(() => {
    api.mockReset();
    lerToken.mockReset().mockResolvedValue("tok");
    redirect.mockClear();
    updateTag.mockReset();
  });

  it("manda o corpo montado para a API com o token e atualiza as vagas públicas", async () => {
    api.mockResolvedValue({ id: "i1", protocolo: "FV27-ABC123", status: "aguardando_equipe", conviteToken: "tk" });
    const r = await inscrever({}, formulario(valido));
    expect(r).toEqual({ criada: { id: "i1", protocolo: "FV27-ABC123", status: "aguardando_equipe", conviteToken: "tk" } });
    expect(api).toHaveBeenCalledWith("/inscricoes", {
      metodo: "POST",
      token: "tok",
      corpo: expect.objectContaining({ categoriaId: CATEGORIA.id, responsavelCompete: true, integrantes: [] }),
    });
    expect(updateTag).toHaveBeenCalledWith("eventos");
  });

  it("erro de validação não chama a API", async () => {
    const r = await inscrever({}, formulario({ ...valido, aceiteTermo: false }));
    expect(r).toEqual({ erro: "Aceite o regulamento e o termo de responsabilidade." });
    expect(api).not.toHaveBeenCalled();
  });

  it("formulário adulterado: mensagem genérica", async () => {
    const f = formulario(valido);
    f.set("rascunho", "{quebrado");
    await expect(inscrever({}, f)).resolves.toEqual({ erro: "Não foi possível ler o formulário. Recarregue a página." });
    await expect(inscrever({}, formulario(valido, { id: 1 }))).resolves.toEqual({ erro: "Não foi possível ler o formulário. Recarregue a página." });
  });

  it("mensagem da API volta para a tela", async () => {
    api.mockRejectedValue(new ErroApi(409, "Você já está inscrito(a) nesta categoria."));
    await expect(inscrever({}, formulario(valido))).resolves.toEqual({ erro: "Você já está inscrito(a) nesta categoria." });
  });

  it("sessão vencida volta ao login para esta página (só caminho interno)", async () => {
    api.mockRejectedValue(new ErroApi(401, "Sessão expirada."));
    await expect(inscrever({}, formulario(valido))).rejects.toThrow("redirect:");
    expect(redirect).toHaveBeenCalledWith("/sessao-expirada?area=usuario&volta=%2Finscricao%2Fcanoa%2Fcat-1");
    lerToken.mockResolvedValue(undefined);
    await expect(inscrever({}, formulario(valido, CATEGORIA, "https://golpe.com"))).rejects.toThrow("redirect:");
    expect(redirect).toHaveBeenLastCalledWith("/sessao-expirada?area=usuario&volta=%2Fminha-conta");
  });
});
