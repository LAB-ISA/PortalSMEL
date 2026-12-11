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
import { matricular } from "../matricula/acoes";
import { acaoMatricula, enviarDocumentoMatricula } from "./acoes-matricula";

const TURMA = "11111111-1111-4111-8111-111111111111";
const DEP = "22222222-2222-4222-8222-222222222222";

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

describe("matricular", () => {
  it("para mim manda só a turma e vai para a página da matrícula", async () => {
    api.mockResolvedValue({ id: "m1", protocolo: "MT27-AAAAAA", status: "confirmada" });
    await expect(matricular({}, form({ turmaId: TURMA, aluno: "eu", volta: "/matricula/surf/x" }))).rejects.toThrow(
      "redirect:/minha-conta/matriculas/m1",
    );
    expect(api).toHaveBeenCalledWith("/matriculas", { metodo: "POST", token: "tok", corpo: { turmaId: TURMA } });
    expect(updateTag).toHaveBeenCalledWith("projetos");
  });

  it("dependente vai junto; erro da API volta para o formulário", async () => {
    api.mockRejectedValue(new ErroApi(409, "Pedro já está matriculado(a) nesta turma."));
    const r = await matricular({}, form({ turmaId: TURMA, aluno: DEP }));
    expect(api.mock.calls[0][1].corpo).toEqual({ turmaId: TURMA, dependenteId: DEP });
    expect(r).toEqual({ erro: "Pedro já está matriculado(a) nesta turma.", valores: { aluno: DEP } });
  });

  it("escolha inválida não chega na API", async () => {
    expect((await matricular({}, form({ turmaId: TURMA, aluno: "../x" }))).erro).toBe("Escolha quem vai fazer as aulas.");
    expect((await matricular({}, form({ turmaId: "x", aluno: "eu" }))).erro).toContain("Recarregue");
    expect(api).not.toHaveBeenCalled();
  });

  it("sem sessão vai para o login", async () => {
    lerToken.mockResolvedValue(null);
    await expect(matricular({}, form({ turmaId: TURMA, aluno: "eu" }))).rejects.toThrow(/redirect:\/sessao-expirada/);
  });
});

describe("acaoMatricula", () => {
  it.each([
    ["cancelar", "/matriculas/m1/cancelar"],
    ["confirmar-vaga", "/matriculas/m1/confirmar-vaga"],
  ])("%s chama %s e atualiza vagas e página", async (acao, caminho) => {
    const r = await acaoMatricula({}, form({ acao, id: "m1" }));
    expect(r.ok).toBe(true);
    expect(api).toHaveBeenCalledWith(caminho, { metodo: "POST", token: "tok", corpo: {} });
    expect(updateTag).toHaveBeenCalledWith("projetos");
    expect(refresh).toHaveBeenCalled();
  });

  it("ação desconhecida não chama a API", async () => {
    expect(await acaoMatricula({}, form({ acao: "toString", id: "m1" }))).toEqual({ erro: "Ação inválida." });
    expect(api).not.toHaveBeenCalled();
  });
});

describe("enviarDocumentoMatricula", () => {
  it("manda o arquivo para o tipo pedido", async () => {
    const arquivo = new File(["x"], "rg.pdf", { type: "application/pdf" });
    const r = await enviarDocumentoMatricula({}, form({ id: "m1", tipoSlug: "identidade", limiteBytes: "1000", arquivo }));
    expect(r.ok).toBe(true);
    expect(api.mock.calls[0][0]).toBe("/matriculas/m1/documentos/identidade");
    expect(api.mock.calls[0][1].metodo).toBe("PUT");
  });

  it("recusa arquivo grande e tipo estranho antes da API", async () => {
    const grande = new File(["xxxxx"], "rg.pdf", { type: "application/pdf" });
    expect((await enviarDocumentoMatricula({}, form({ id: "m1", tipoSlug: "identidade", limiteBytes: "2", arquivo: grande }))).erro).toContain("limite");
    expect((await enviarDocumentoMatricula({}, form({ id: "m1", tipoSlug: "../x", arquivo: grande }))).erro).toBe("Tipo de documento inválido.");
    expect(api).not.toHaveBeenCalled();
  });
});
