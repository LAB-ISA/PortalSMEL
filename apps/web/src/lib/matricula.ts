import type { MatriculaResumo, Turma } from "@festival-de-verao/shared-types";
import { formatarPrazo } from "./inscricao";

/** Regras de tela da matrícula (a API decide de verdade: vaga, idade, duplicidade). */

export type SituacaoTurma = "fechada" | "lotada" | "aberta";

export function situacaoTurma(t: Pick<Turma, "matriculasAbertas" | "vagas" | "inscritos">): SituacaoTurma {
  if (!t.matriculasAbertas) return "fechada";
  return t.inscritos >= t.vagas ? "lotada" : "aberta";
}

export function hrefMatricula(projetoSlug: string, turmaId: string): string {
  return `/matricula/${encodeURIComponent(projetoSlug)}/${encodeURIComponent(turmaId)}`;
}

/** Idade hoje (aniversário exato), a partir de AAAA-MM-DD. */
export function idadeHoje(nascimentoIso: string, hoje: Date = new Date()): number {
  const [a, m, d] = nascimentoIso.slice(0, 10).split("-").map(Number);
  let idade = hoje.getFullYear() - a;
  if (hoje.getMonth() + 1 < m || (hoje.getMonth() + 1 === m && hoje.getDate() < d)) idade -= 1;
  return idade;
}

/** Por que a pessoa não cabe na turma, ou null. Mesmo texto da API. */
export function foraDaFaixa(nome: string, idade: number, t: Pick<Turma, "idadeMinima" | "idadeMaxima">): string | null {
  if (t.idadeMinima !== null && idade < t.idadeMinima) return `${nome} não tem a idade mínima da turma (${t.idadeMinima} anos).`;
  if (t.idadeMaxima !== null && idade > t.idadeMaxima) return `${nome} passa da idade máxima da turma (${t.idadeMaxima} anos).`;
  return null;
}

/** O que falta na matrícula, em uma linha; urgente = depende de quem matriculou. */
export function proximoPassoMatricula(
  m: Pick<MatriculaResumo, "status" | "posicaoEspera" | "filaConfirmarAte">,
): { titulo: string; urgente: boolean } {
  if (m.filaConfirmarAte && m.status !== "cancelada") {
    return { titulo: `Abriu uma vaga! Confirme até ${formatarPrazo(m.filaConfirmarAte)}`, urgente: true };
  }
  switch (m.status) {
    case "pendente_documentos":
      return { titulo: "Envie os documentos que faltam", urgente: true };
    case "em_analise":
      return { titulo: "A organização está conferindo os documentos", urgente: false };
    case "confirmada":
      return { titulo: "Tudo certo: é só ir para a aula", urgente: false };
    case "lista_espera":
      return { titulo: m.posicaoEspera ? `Posição ${m.posicaoEspera} na lista de espera` : "Na lista de espera", urgente: false };
    case "cancelada":
      return { titulo: "Matrícula cancelada", urgente: false };
  }
}
