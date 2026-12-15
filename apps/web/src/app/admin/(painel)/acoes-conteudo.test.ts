import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const updateTag = vi.fn();
vi.mock("next/cache", () => ({ updateTag: (t: string) => updateTag(t), refresh: () => {} }));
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
import { criarGestor, criarTipoDocumento, enviarAviso, salvarEvento, definirGestorModalidade, removerCategoria, removerFotoCapa, salvarCategoria, salvarFoto, salvarGestor, salvarModalidade, salvarRedes, salvarTipoDocumento } from "./acoes-conteudo";

const ID = "3f2b8c1e-1d2a-4b3c-8d4e-5f6a7b8c9d0e";
const form = (campos: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) for (const item of [v].flat()) f.append(k, item);
  return f;
};

describe("ações do painel", () => {
  beforeEach(() => {
    api.mockReset();
    updateTag.mockReset();
  });

  it("salvarCategoria na tela de vagas manda só limiteVagas e a confirmação da fila", async () => {
    api.mockResolvedValueOnce({});
    const r = await salvarCategoria({}, form({ id: ID, vagas: "12", confirmarPromocaoFila: "sim" }));
    expect(r.ok).toBe(true);
    expect(api).toHaveBeenCalledWith(`/admin/categorias/${ID}`, {
      metodo: "PATCH",
      token: "tk",
      corpo: { limiteVagas: 12, confirmarPromocaoFila: true },
    });
    expect(updateTag).toHaveBeenCalledWith("eventos");
  });

  it("salvarCategoria cria na modalidade, com idade máxima vazia como null", async () => {
    api.mockResolvedValueOnce({});
    await salvarCategoria(
      {},
      form({ modalidadeId: ID, nome: "Open", genero: "misto", vagas: "16", idadeMinima: "18", idadeMaxima: "", atletasMin: "2", atletasMax: "2" }),
    );
    expect(api).toHaveBeenCalledWith(`/admin/modalidades/${ID}/categorias`, {
      metodo: "POST",
      token: "tk",
      corpo: { nome: "Open", genero: "misto", limiteVagas: 16, idadeMinima: 18, idadeMaxima: null, atletasMin: 2, atletasMax: 2 },
    });
  });

  it("salvarCategoria com vários nomes (um por linha) cria todas pelo lote", async () => {
    api.mockResolvedValueOnce([]);
    const r = await salvarCategoria(
      {},
      form({ modalidadeId: ID, nomes: "Masculino Sub 12\r\nFeminino Sub 12\n", genero: "livre", vagas: "24", idadeMinima: "", idadeMaxima: "12", atletasMin: "1", atletasMax: "1" }),
    );
    expect(api).toHaveBeenCalledWith(`/admin/modalidades/${ID}/categorias/lote`, {
      metodo: "POST",
      token: "tk",
      corpo: { nomes: ["Masculino Sub 12", "Feminino Sub 12"], genero: "livre", limiteVagas: 24, idadeMinima: null, idadeMaxima: 12, atletasMin: 1, atletasMax: 1 },
    });
    expect(r).toMatchObject({ ok: true, mensagem: "2 categorias criadas: Masculino Sub 12, Feminino Sub 12." });
  });

  it("salvarCategoria com um nome só no campo de lista usa a criação simples; lista inválida nem chama a API", async () => {
    api.mockResolvedValueOnce({});
    await salvarCategoria({}, form({ modalidadeId: ID, nomes: " Open ", genero: "livre", vagas: "16", atletasMin: "1", atletasMax: "1" }));
    expect(api.mock.calls[0][0]).toBe(`/admin/modalidades/${ID}/categorias`);
    expect(api.mock.calls[0][1].corpo).toMatchObject({ nome: "Open" });

    api.mockReset();
    const r = await salvarCategoria({}, form({ modalidadeId: ID, nomes: "Open\nopen", genero: "livre", vagas: "16", atletasMin: "1", atletasMax: "1" }));
    expect(r.erro).toBe('O nome "open" aparece mais de uma vez.');
    expect(r.valores?.nomes).toBe("Open\nopen");
    expect(api).not.toHaveBeenCalled();
  });

  it("salvarCategoria recusa número quebrado sem chamar a API", async () => {
    const r = await salvarCategoria({}, form({ id: ID, vagas: "2.5" }));
    expect(r.erro).toMatch(/inteiros/);
    expect(api).not.toHaveBeenCalled();
  });

  it("removerCategoria devolve a mensagem da API quando há inscrições", async () => {
    api.mockRejectedValueOnce(new ErroApi(409, "Esta categoria tem inscrições e não pode ser removida."));
    const r = await removerCategoria({}, form({ id: ID }));
    expect(r.erro).toBe("Esta categoria tem inscrições e não pode ser removida.");
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("salvarModalidade cria no evento e abre as categorias da nova modalidade", async () => {
    api.mockResolvedValueOnce({ slug: "beach-tennis" });
    await expect(
      salvarModalidade(
        {},
        form({ eventoSlug: "festival-de-verao-2027", eventoId: ID, nome: "Beach Tennis", local: "Itaúna", data: "20 de janeiro", horario: "8h", documentos: ["identidade", "termo"] }),
      ),
    ).rejects.toThrow("redirect:/admin/eventos/festival-de-verao-2027/modalidades/beach-tennis/categorias");
    expect(api.mock.calls[0][0]).toBe("/admin/modalidades");
    expect(api.mock.calls[0][1].corpo).toMatchObject({ eventoId: ID, nome: "Beach Tennis", documentos: ["identidade", "termo"], descricao: null, dataProva: null });
  });

  it("salvarModalidade recusa slug de evento estranho (o redirect usa esse valor)", async () => {
    const r = await salvarModalidade({}, form({ eventoSlug: "//fora.com", eventoId: ID, nome: "X" }));
    expect(r.erro).toBeDefined();
    expect(api).not.toHaveBeenCalled();
  });

  it("salvarFoto só aceita os alvos conhecidos", async () => {
    const arquivo = new File(["x"], "f.jpg", { type: "image/jpeg" });
    expect((await salvarFoto({}, form({ alvo: "admin", id: ID }))).erro).toBeDefined();
    const f = form({ alvo: "pagina", id: "../segredo", descricao: "d" });
    f.set("arquivo", arquivo);
    expect((await salvarFoto({}, f)).erro).toBe("Página inválida.");
    expect(api).not.toHaveBeenCalled();
  });

  it("salvarFoto de página manda para /admin/fotos/:chave e expira as fotos", async () => {
    api.mockResolvedValueOnce({});
    const f = form({ alvo: "pagina", id: "noticias", descricao: "Praia" });
    f.set("arquivo", new File(["x"], "f.jpg", { type: "image/jpeg" }));
    expect((await salvarFoto({}, f)).ok).toBe(true);
    expect(api.mock.calls[0][0]).toBe("/admin/fotos/noticias");
    expect(updateTag).toHaveBeenCalledWith("fotos");
  });

  it("salvarFoto da modalidade manda para /admin/modalidades/:id/imagem e expira os eventos", async () => {
    api.mockResolvedValueOnce({});
    const f = form({ alvo: "modalidade", id: ID, descricao: "Surfista" });
    f.set("arquivo", new File(["x"], "f.jpg", { type: "image/jpeg" }));
    expect((await salvarFoto({}, f)).ok).toBe(true);
    expect(api.mock.calls[0][0]).toBe(`/admin/modalidades/${ID}/imagem`);
    expect(api.mock.calls[0][1]).toMatchObject({ metodo: "PUT", token: "tk" });
    expect(updateTag).toHaveBeenCalledWith("eventos");
  });

  it("removerFotoCapa da modalidade apaga a foto do painel; id inválido não chama a API", async () => {
    api.mockResolvedValueOnce(undefined);
    expect((await removerFotoCapa({}, form({ alvo: "modalidade", id: ID }))).ok).toBe(true);
    expect(api).toHaveBeenCalledWith(`/admin/modalidades/${ID}/imagem`, { metodo: "DELETE", token: "tk" });
    expect(updateTag).toHaveBeenCalledWith("eventos");
    api.mockClear();
    expect((await removerFotoCapa({}, form({ alvo: "modalidade", id: "../x" }))).erro).toBeDefined();
    expect(api).not.toHaveBeenCalled();
  });

  it("salvarRedes manda null quando o campo fica vazio", async () => {
    api.mockResolvedValueOnce({});
    await salvarRedes({}, form({ instagram: "" }));
    expect(api).toHaveBeenCalledWith("/admin/redes", { metodo: "PUT", token: "tk", corpo: { instagram: null } });
  });
});

describe("documentos exigidos e tipos de documento", () => {
  beforeEach(() => {
    api.mockReset();
    updateTag.mockReset();
  });

  const edicao = { eventoSlug: "festival-de-verao-2027", id: ID, nome: "Surf", local: "Itaúna", data: "20/01", horario: "8h", documentos: ["identidade", "atestado-medico"] };

  it("documento novo com gente inscrita: a API pede confirmação e a tela recebe a pergunta, sem salvar", async () => {
    api.mockRejectedValueOnce(new ErroApi(409, "Esta mudança pede Atestado médico a 2 inscrições já feitas.", "CONFIRMAR_DOCUMENTOS"));
    const r = await salvarModalidade({}, form(edicao));
    expect(r).toMatchObject({ confirmar: "Esta mudança pede Atestado médico a 2 inscrições já feitas.", valores: { nome: "Surf", documentos: "identidade,atestado-medico" } });
    expect(r.erro).toBeUndefined();
    expect(api.mock.calls[0][1].corpo.confirmarDocumentos).toBeUndefined();
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("confirmado, manda confirmarDocumentos e diz que os inscritos foram avisados", async () => {
    api.mockResolvedValueOnce({ slug: "surf" });
    const r = await salvarModalidade({}, form({ ...edicao, confirmarDocumentos: "sim" }));
    expect(api.mock.calls[0][1].corpo.confirmarDocumentos).toBe(true);
    expect(r.ok).toBe(true);
    expect(r.mensagem).toMatch(/avisamos por e-mail/i);
  });

  it("editar a modalidade atualiza também a galeria (o nome aparece no filtro e no texto das fotos)", async () => {
    api.mockResolvedValueOnce({ slug: "surf" });
    expect((await salvarModalidade({}, form(edicao))).ok).toBe(true);
    expect(updateTag).toHaveBeenCalledWith("eventos");
    expect(updateTag).toHaveBeenCalledWith("galeria");
  });

  it("editar o evento atualiza também a galeria", async () => {
    api.mockResolvedValueOnce({});
    expect((await salvarEvento({}, form({ id: ID, nome: "Festival de Verão" }))).ok).toBe(true);
    expect(updateTag).toHaveBeenCalledWith("eventos");
    expect(updateTag).toHaveBeenCalledWith("galeria");
  });

  it("salvarEvento manda a abertura em horário de Brasília e o fechamento vazio como null", async () => {
    api.mockResolvedValueOnce({});
    const r = await salvarEvento({}, form({ id: ID, nome: "Festival de Verão", abreEm: "2026-12-20T09:00", fechaEm: "" }));
    expect(r.ok).toBe(true);
    expect(api.mock.calls[0][1].corpo).toMatchObject({ inscricoesInicio: "2026-12-20T09:00:00-03:00", inscricoesFim: null });
    expect(updateTag).toHaveBeenCalledWith("eventos");
  });

  it("salvarEvento com data de abertura inválida não chama a API", async () => {
    const r = await salvarEvento({}, form({ id: ID, nome: "Festival de Verão", abreEm: "xx", fechaEm: "" }));
    expect(r.erro).toBe("Data e hora de abertura inválidas.");
    expect(api).not.toHaveBeenCalled();
  });

  it("criarTipoDocumento manda nome, descrição e se vale para todas as inscrições", async () => {
    api.mockResolvedValueOnce({});
    const r = await criarTipoDocumento({}, form({ nome: "Carteira da federação", descricao: "", reaproveitavel: "nao" }));
    expect(api).toHaveBeenCalledWith("/admin/tipos-documento", {
      metodo: "POST",
      token: "tk",
      corpo: { nome: "Carteira da federação", descricao: null, reaproveitavel: false },
    });
    expect(r.ok).toBe(true);
  });

  it("criarTipoDocumento sem dizer se vale para todas não chama a API", async () => {
    const r = await criarTipoDocumento({}, form({ nome: "Carteira da federação" }));
    expect(r.erro).toBeDefined();
    expect(api).not.toHaveBeenCalled();
  });

  it("salvarTipoDocumento edita ou ativa/desativa e expira o site (o nome aparece nas modalidades)", async () => {
    api.mockResolvedValue({});
    await salvarTipoDocumento({}, form({ id: ID, nome: "Carteira federativa", descricao: "Estadual" }));
    expect(api).toHaveBeenLastCalledWith(`/admin/tipos-documento/${ID}`, { metodo: "PATCH", token: "tk", corpo: { nome: "Carteira federativa", descricao: "Estadual" } });
    await salvarTipoDocumento({}, form({ id: ID, ativo: "nao" }));
    expect(api).toHaveBeenLastCalledWith(`/admin/tipos-documento/${ID}`, { metodo: "PATCH", token: "tk", corpo: { ativo: false } });
    expect(updateTag).toHaveBeenCalledWith("eventos");
  });

  it("salvarTipoDocumento recusa id estranho", async () => {
    expect((await salvarTipoDocumento({}, form({ id: "../x", ativo: "nao" }))).erro).toBeDefined();
    expect(api).not.toHaveBeenCalled();
  });

  it("enviarAviso primeiro só conta quem recebe e pede confirmação, sem enviar", async () => {
    api.mockResolvedValueOnce({ destinatarios: 12 });
    const r = await enviarAviso({}, form({ modalidadeId: ID, categoriaId: "", assunto: "Prova adiada", mensagem: "Por causa da chuva,\r\n\r\na prova foi para domingo." }));
    expect(api).toHaveBeenCalledWith("/admin/avisos", {
      metodo: "POST",
      token: "tk",
      corpo: { modalidadeId: ID, assunto: "Prova adiada", mensagem: "Por causa da chuva,\n\na prova foi para domingo.", incluirListaEspera: false, previa: true },
    });
    expect(r.confirmar).toContain("12 pessoas");
    expect(r.valores).toMatchObject({ modalidadeId: ID, categoriaId: "", listaEspera: "nao" });
  });

  it("enviarAviso mostra na confirmação os links da mensagem e avisa dos que levam para fora do site da Prefeitura", async () => {
    api.mockResolvedValueOnce({ destinatarios: 5 });
    const r = await enviarAviso(
      {},
      form({ modalidadeId: ID, assunto: "Tabela", mensagem: "Veja https://www.saquarema.rj.gov.br/tabela e responda https://forms.gle/abc." }),
    );
    expect(r.confirmar).toContain("Links na mensagem: https://www.saquarema.rj.gov.br/tabela, https://forms.gle/abc.");
    expect(r.confirmar).toContain("Atenção: https://forms.gle/abc leva para fora do site da Prefeitura");
  });

  it("enviarAviso sem link não fala de links", async () => {
    api.mockResolvedValueOnce({ destinatarios: 5 });
    const r = await enviarAviso({}, form({ modalidadeId: ID, assunto: "Prova", mensagem: "A prova começa às 8h na Vila." }));
    expect(r.confirmar).not.toContain("Links");
  });

  it("enviarAviso confirmado manda de verdade (com categoria e lista de espera)", async () => {
    const CAT = "7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
    api.mockResolvedValueOnce({ id: "a-1", destinatarios: 3 });
    const r = await enviarAviso(
      {},
      form({ modalidadeId: ID, categoriaId: CAT, incluirListaEspera: "sim", assunto: "Mudou o local", mensagem: "A prova será na Praia da Vila.", confirmado: "sim" }),
    );
    expect(api).toHaveBeenCalledWith("/admin/avisos", {
      metodo: "POST",
      token: "tk",
      corpo: { modalidadeId: ID, categoriaId: CAT, assunto: "Mudou o local", mensagem: "A prova será na Praia da Vila.", incluirListaEspera: true },
    });
    expect(r.ok).toBe(true);
    expect(r.mensagem).toContain("3 pessoas");
  });

  it("enviarAviso sem ninguém para avisar ou com texto curto não segue", async () => {
    api.mockResolvedValueOnce({ destinatarios: 0 });
    expect((await enviarAviso({}, form({ modalidadeId: ID, assunto: "Aviso", mensagem: "Mensagem longa o bastante." }))).erro).toContain("Ninguém");
    const curto = await enviarAviso({}, form({ modalidadeId: ID, assunto: "A", mensagem: "curta" }));
    expect(curto.erros).toEqual({ assunto: expect.any(String), mensagem: expect.any(String) });
    expect(api).toHaveBeenCalledTimes(1);
  });

  it("com senha provisória a API recusa (TROCAR_SENHA) e a ação leva para a troca de senha", async () => {
    api.mockRejectedValueOnce(new ErroApi(403, "Troque a sua senha provisória para continuar.", "TROCAR_SENHA"));
    await expect(salvarTipoDocumento({}, form({ id: ID, ativo: "nao" }))).rejects.toThrow("redirect:/admin/trocar-senha");
  });

  it("criarGestor manda nome, e-mail e senha provisória e avisa para repassar a senha", async () => {
    api.mockResolvedValueOnce({});
    const r = await criarGestor({}, form({ nome: "Paulo Surf", email: " Paulo@Prefeitura.rj.gov.br ", senha: "Provisoria9" }));
    expect(api).toHaveBeenCalledWith("/admin/gestores", {
      metodo: "POST",
      token: "tk",
      corpo: { nome: "Paulo Surf", email: "paulo@prefeitura.rj.gov.br", senha: "Provisoria9" },
    });
    expect(r.ok).toBe(true);
    expect(r.mensagem).toContain("Provisoria9");
  });

  it("criarGestor valida antes de chamar a API e devolve os valores (sem a senha)", async () => {
    const r = await criarGestor({}, form({ nome: "Pa", email: "sem-arroba", senha: "curta" }));
    expect(r.erros).toEqual({ nome: expect.any(String), email: expect.any(String), senha: expect.any(String) });
    expect(r.valores).toEqual({ nome: "Pa", email: "sem-arroba" });
    expect(api).not.toHaveBeenCalled();
  });

  it("salvarGestor manda só o que veio: nome, senha nova ou ativo", async () => {
    api.mockResolvedValue({});
    await salvarGestor({}, form({ id: ID, nome: "Paulo Silva" }));
    expect(api).toHaveBeenLastCalledWith(`/admin/gestores/${ID}`, { metodo: "PATCH", token: "tk", corpo: { nome: "Paulo Silva" } });
    const r = await salvarGestor({}, form({ id: ID, senha: "NovaProv88" }));
    expect(api).toHaveBeenLastCalledWith(`/admin/gestores/${ID}`, { metodo: "PATCH", token: "tk", corpo: { senha: "NovaProv88" } });
    expect(r.mensagem).toContain("NovaProv88");
    await salvarGestor({}, form({ id: ID, ativo: "nao" }));
    expect(api).toHaveBeenLastCalledWith(`/admin/gestores/${ID}`, { metodo: "PATCH", token: "tk", corpo: { ativo: false } });
  });

  it("salvarGestor recusa id estranho e senha curta", async () => {
    expect((await salvarGestor({}, form({ id: "../x", ativo: "nao" }))).erro).toBeDefined();
    expect((await salvarGestor({}, form({ id: ID, senha: "123" }))).erro).toBeDefined();
    expect(api).not.toHaveBeenCalled();
  });

  it("definirGestorModalidade liga ou desliga o gestor da modalidade", async () => {
    api.mockResolvedValue({});
    const OUTRO = "7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
    await definirGestorModalidade({}, form({ id: ID, coordenadorId: OUTRO }));
    expect(api).toHaveBeenLastCalledWith(`/admin/modalidades/${ID}`, { metodo: "PATCH", token: "tk", corpo: { coordenadorId: OUTRO } });
    const r = await definirGestorModalidade({}, form({ id: ID, coordenadorId: "" }));
    expect(api).toHaveBeenLastCalledWith(`/admin/modalidades/${ID}`, { metodo: "PATCH", token: "tk", corpo: { coordenadorId: null } });
    expect(r.ok).toBe(true);
    expect((await definirGestorModalidade({}, form({ id: ID, coordenadorId: "x" }))).erro).toBeDefined();
  });
});
