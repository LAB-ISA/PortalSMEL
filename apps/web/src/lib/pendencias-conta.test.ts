import type { InscricaoDetalhe, InscricaoResumo } from "@festival-de-verao/shared-types";
import { describe, expect, it } from "vitest";
import { pendenciasDaConta, quantoFalta } from "./pendencias-conta";

// 10/01/2027, 09h em Brasília.
const agora = new Date("2027-01-10T12:00:00Z");

const resumo = (extra: Partial<InscricaoResumo>): InscricaoResumo => ({
  id: "i1",
  protocolo: "FV27-0001",
  eventoSlug: "festival",
  modalidadeSlug: "surf",
  modalidade: "Surf",
  categoriaId: "c1",
  categoria: "Feminino Open",
  status: "pendente_documentos",
  criadaEm: "2027-01-05T12:00:00Z",
  souResponsavel: true,
  ...extra,
});

const detalhe = (r: InscricaoResumo, docs: { tipo: string; status: "pendente" | "recusado" | "em_analise" | "aprovado" }[], integrante = { nome: "Marina Costa", responsavel: true }) =>
  ({
    ...r,
    formato: "individual",
    atletasMin: 1,
    atletasMax: 1,
    linhaDoTempo: [],
    evento: "Festival de Verão 2027",
    presente: false,
    avaliacao: null,
    integrantes: [
      {
        id: "g1",
        nome: integrante.nome,
        situacao: "confirmado",
        responsavel: integrante.responsavel,
        menor: false,
        dependente: !integrante.responsavel,
        podeEnviar: true,
        documentos: docs.map((d, n) => ({ tipoSlug: `t${n}`, tipo: d.tipo, reaproveitavel: false, status: d.status })),
      },
    ],
  }) as InscricaoDetalhe;

describe("quantoFalta", () => {
  it("conta em dias do calendário de Brasília", () => {
    expect(quantoFalta("2027-01-11T02:00:00Z", agora)).toBe("vence hoje"); // 10/01 23h em Brasília
    expect(quantoFalta("2027-01-11T12:00:00Z", agora)).toBe("vence amanhã");
    expect(quantoFalta("2027-01-15T12:00:00Z", agora)).toBe("faltam 5 dias");
    expect(quantoFalta("2027-01-10T11:00:00Z", agora)).toBe("prazo vencido");
  });
});

describe("pendenciasDaConta", () => {
  it("junta os documentos que faltam da inscrição numa linha só, com o prazo", () => {
    const r = resumo({ prazoEm: "2027-01-15T12:00:00Z" });
    const lista = pendenciasDaConta(
      [r],
      [
        detalhe(r, [
          { tipo: "Atestado médico", status: "pendente" },
          { tipo: "RG", status: "pendente" },
          { tipo: "Termo", status: "recusado" },
          { tipo: "CPF", status: "em_analise" },
        ]),
      ],
      agora,
    );
    expect(lista).toEqual([
      {
        titulo: "Enviar 3 documentos (1 recusado)",
        onde: "Surf, Feminino Open",
        ate: "até 15/01 às 09:00",
        prazo: "faltam 5 dias",
        acao: "Enviar documentos",
        href: "/minha-conta/inscricoes/i1#titulo-equipe",
        urgente: false,
      },
    ]);
  });

  it("documento único recusado de dependente, convocação da fila e passo da equipe, com o prazo mais curto primeiro", () => {
    const docs = resumo({ id: "i1", prazoEm: "2027-01-13T12:00:00Z" });
    const fila = resumo({ id: "i2", protocolo: "FV27-0002", status: "aguardando_equipe", filaConfirmarAte: "2027-01-11T12:00:00Z" });
    const equipe = resumo({ id: "i3", protocolo: "FV27-0003", status: "aguardando_equipe", modalidade: "Vôlei", categoria: "Dupla" });
    const lista = pendenciasDaConta(
      [docs, fila, equipe],
      [detalhe(docs, [{ tipo: "RG", status: "recusado" }], { nome: "Theo Costa", responsavel: false })],
      agora,
    );
    expect(lista.map((p) => [p.titulo, p.onde, p.prazo, p.acao, p.urgente])).toEqual([
      ["Confirmar a vaga que abriu", "Surf, Feminino Open", "vence amanhã", "Confirmar vaga", true],
      ["Enviar de novo: RG de Theo", "Surf, Feminino Open", "faltam 3 dias", "Enviar documentos", false],
      ["Chame o resto da equipe pelo link", "Vôlei, Dupla", undefined, "Ver inscrição", false],
    ]);
  });

  it("ignora o que não depende da pessoa", () => {
    expect(pendenciasDaConta([resumo({ status: "em_analise" }), resumo({ status: "confirmada" }), resumo({ status: "aguardando_equipe", souResponsavel: false })], [], agora)).toEqual([]);
  });
});
