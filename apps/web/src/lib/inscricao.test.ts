import { describe, expect, it } from "vitest";
import { formatarPrazo, lerRascunho, linkConvite, montarIntegrante, proximoPasso, montarCorpoInscricao, rascunhoVazio, vagasParaAtletas, type RascunhoInscricao } from "./inscricao";

const HOJE = new Date("2026-12-08T12:00:00Z");
const dupla = { id: "3f2b8c1e-1d2a-4b3c-8d4e-5f6a7b8c9d0e", atletasMin: 2, atletasMax: 2 };
const equipe = { ...dupla, atletasMin: 4, atletasMax: 6 };
const individual = { ...dupla, atletasMin: 1, atletasMax: 1 };
const aceito = (r: Partial<RascunhoInscricao>): RascunhoInscricao => ({ ...rascunhoVazio(), aceiteRegulamento: true, aceiteTermo: true, ...r });
const menor = { tipo: "menor" as const, nome: "Júlia Pires", nascimento: "02/08/2011", cpf: "111.444.777-35", responsavelEmail: "paula@email.com", responsavelNome: "Paula", camiseta: "P" };

describe("montarCorpoInscricao", () => {
  it("dupla em que o responsável compete: corpo com a categoria e sem atletas extras", () => {
    const r = montarCorpoInscricao(aceito({ compete: true, camiseta: "M", emergenciaNome: " Ana ", emergenciaTelefone: "22999990000" }), dupla, HOJE);
    expect(r).toEqual({
      corpo: {
        categoriaId: dupla.id,
        responsavelCompete: true,
        camiseta: "M",
        emergenciaNome: "Ana",
        emergenciaTelefone: "22999990000",
        aceiteRegulamento: true,
        aceiteTermo: true,
        aceiteImagem: false,
        integrantes: [],
      },
    });
  });

  it("menor: data vira ISO, CPF só números, e-mail do responsável conferido", () => {
    const r = montarCorpoInscricao(aceito({ compete: false, atletas: [menor] }), individual, HOJE);
    expect("corpo" in r && r.corpo.integrantes).toEqual([
      { tipo: "menor", nome: "Júlia Pires", nascimento: "2011-08-02", cpf: "11144477735", responsavelEmail: "paula@email.com", responsavelNome: "Paula", camiseta: "P" },
    ]);
    expect(montarCorpoInscricao(aceito({ compete: false, atletas: [{ ...menor, responsavelEmail: "x" }] }), individual, HOJE)).toEqual({ erro: "Júlia Pires: informe um e-mail válido para o responsável." });
    expect(montarCorpoInscricao(aceito({ compete: false, atletas: [{ ...menor, cpf: "123" }] }), individual, HOJE)).toEqual({ erro: "Júlia Pires: CPF inválido." });
  });

  it("maior de idade não entra como menor", () => {
    const r = montarCorpoInscricao(aceito({ compete: false, atletas: [{ ...menor, nascimento: "02/08/2000" }] }), individual, HOJE);
    expect(r).toEqual({ erro: "Júlia Pires é maior de idade: mande o link de convite para entrar com a própria conta." });
  });

  it("dependente vai só com o id", () => {
    const r = montarCorpoInscricao(aceito({ compete: true, atletas: [{ tipo: "dependente", dependenteId: "dep-1", camiseta: "" }] }), dupla, HOJE);
    expect("corpo" in r && r.corpo.integrantes).toEqual([{ tipo: "dependente", dependenteId: "dep-1" }]);
  });

  it("recusa individual sem atleta, atletas demais, individual com dois e o mesmo dependente duas vezes", () => {
    expect(montarCorpoInscricao(aceito({ compete: false }), individual, HOJE)).toEqual({ erro: "Inclua pelo menos um atleta." });
    const dep = { tipo: "dependente" as const, dependenteId: "dep-1", camiseta: "" };
    expect(montarCorpoInscricao(aceito({ compete: true, atletas: [dep, { ...dep, dependenteId: "dep-2" }] }), dupla, HOJE)).toEqual({ erro: "Esta categoria aceita no máximo 2 atletas." });
    expect(montarCorpoInscricao(aceito({ compete: true, atletas: [dep] }), individual, HOJE)).toEqual({ erro: "A inscrição individual é de um atleta só." });
    expect(montarCorpoInscricao(aceito({ compete: false, atletas: [dep, dep] }), dupla, HOJE)).toEqual({ erro: "O mesmo dependente aparece duas vezes." });
  });

  it("técnico/responsável sem competir pode abrir dupla ou equipe adulta para chamar todos pelo link", () => {
    const rDupla = montarCorpoInscricao(aceito({ compete: false }), dupla, HOJE);
    expect(rDupla).toEqual({
      corpo: {
        categoriaId: dupla.id,
        responsavelCompete: false,
        aceiteRegulamento: true,
        aceiteTermo: true,
        aceiteImagem: false,
        integrantes: [],
      },
    });
    expect(montarCorpoInscricao(aceito({ compete: false }), equipe, HOJE)).toEqual({ erro: "Dê um nome para a equipe." });
    const rEquipe = montarCorpoInscricao(aceito({ compete: false, nomeEquipe: "Vila Adulto" }), equipe, HOJE);
    expect("corpo" in rEquipe && rEquipe.corpo).toMatchObject({
      responsavelCompete: false,
      nomeEquipe: "Vila Adulto",
      integrantes: [],
    });
  });

  it("equipe precisa de nome; termos são obrigatórios", () => {
    expect(montarCorpoInscricao(aceito({ compete: true }), equipe, HOJE)).toEqual({ erro: "Dê um nome para a equipe." });
    expect("corpo" in montarCorpoInscricao(aceito({ compete: true, nomeEquipe: " Remadores " }), equipe, HOJE)).toBe(true);
    expect(montarCorpoInscricao({ ...rascunhoVazio(), compete: true }, dupla, HOJE)).toEqual({ erro: "Aceite o regulamento e o termo de responsabilidade." });
  });
});

describe("vagasParaAtletas", () => {
  it("quanto cabe além do responsável", () => {
    expect(vagasParaAtletas(equipe, true)).toBe(5);
    expect(vagasParaAtletas(equipe, false)).toBe(6);
    expect(vagasParaAtletas(individual, true)).toBe(0);
  });
});

describe("linkConvite", () => {
  it("monta o link do convite com o código escapado", () => {
    expect(linkConvite("https://esporte.saquarema.rj.gov.br/", "a+b/c")).toBe("https://esporte.saquarema.rj.gov.br/convite?token=a%2Bb%2Fc");
  });
});

describe("lerRascunho", () => {
  it("lê o JSON do formulário e descarta o que não for do formato esperado", () => {
    const json = JSON.stringify({
      compete: true,
      camiseta: "G",
      emergenciaNome: 3,
      nomeEquipe: "Vila",
      atletas: [{ tipo: "dependente", dependenteId: "d1" }, { tipo: "hacker" }, "x", { tipo: "menor", nome: "Ana", cpf: 1 }],
      aceiteRegulamento: "sim",
      aceiteTermo: true,
      extra: "ignorado",
    });
    expect(lerRascunho(json)).toEqual({
      ...rascunhoVazio(),
      compete: true,
      camiseta: "G",
      nomeEquipe: "Vila",
      atletas: [
        { tipo: "dependente", dependenteId: "d1", camiseta: "" },
        { tipo: "menor", nome: "Ana", nascimento: "", cpf: "", responsavelEmail: "", responsavelNome: "", camiseta: "" },
      ],
      aceiteRegulamento: false,
      aceiteTermo: true,
    });
  });

  it("JSON quebrado, vazio ou que não é objeto: null", () => {
    expect(lerRascunho("{")).toBeNull();
    expect(lerRascunho("")).toBeNull();
    expect(lerRascunho("[1]")).toBeNull();
    expect(lerRascunho(JSON.stringify({ atletas: new Array(40).fill({ tipo: "dependente", dependenteId: "d" }) }))).toBeNull();
  });
});

describe("proximoPasso", () => {
  const base = { status: "aguardando_equipe" as const, souResponsavel: true };

  it("diz o que falta, conforme a situação e quem está vendo", () => {
    expect(proximoPasso(base)).toEqual({ titulo: "Chame o resto da equipe pelo link", urgente: true });
    expect(proximoPasso({ ...base, souResponsavel: false })).toEqual({ titulo: "Aguardando o resto da equipe", urgente: false });
    expect(proximoPasso({ ...base, status: "aguardando_autorizacao" })).toEqual({ titulo: "Falta a autorização do responsável de um menor", urgente: true });
    expect(proximoPasso({ ...base, status: "pendente_documentos" })).toEqual({ titulo: "Envie os documentos que faltam", urgente: true });
    expect(proximoPasso({ ...base, status: "em_analise" })).toEqual({ titulo: "A organização está conferindo os documentos", urgente: false });
    expect(proximoPasso({ ...base, status: "confirmada" })).toEqual({ titulo: "Tudo certo", urgente: false });
  });

  it("lista de espera: posição, ou vaga aberta para confirmar", () => {
    expect(proximoPasso({ ...base, status: "lista_espera", posicaoEspera: 3 })).toEqual({ titulo: "Posição 3 na lista de espera", urgente: false });
    expect(proximoPasso({ ...base, status: "pendente_documentos", filaConfirmarAte: "2026-12-10T15:00:00Z" })).toEqual({
      titulo: "Abriu uma vaga! Confirme até 10/12 às 12:00",
      urgente: true,
    });
  });
});

describe("formatarPrazo", () => {
  it("dia e hora no horário de Brasília", () => {
    expect(formatarPrazo("2026-12-15T02:30:00Z")).toBe("14/12 às 23:30");
  });
});

describe("montarIntegrante", () => {
  it("valida um atleta sozinho, para incluir depois de criada a inscrição", () => {
    expect(montarIntegrante({ tipo: "dependente", dependenteId: "d1", camiseta: "G" }, HOJE)).toEqual({ integrante: { tipo: "dependente", dependenteId: "d1", camiseta: "G" } });
    expect(montarIntegrante({ ...menor, cpf: "1" }, HOJE)).toEqual({ erro: "Júlia Pires: CPF inválido." });
    expect(montarIntegrante({ tipo: "dependente", dependenteId: "", camiseta: "" }, HOJE)).toEqual({ erro: "Escolha o dependente." });
  });
});
