// Matrícula em turma de projeto ou escolinha (etapa 4): o que a API devolve para o cidadão e para o painel.
import type { DocumentoExigido, EventoLinhaDoTempo, StatusInscricao } from './inscricoes';

/** Mesmo vocabulário da inscrição (os selos do front são os mesmos), sem as etapas de equipe e autorização. */
export type StatusMatricula = Extract<
  StatusInscricao,
  'pendente_documentos' | 'em_analise' | 'confirmada' | 'lista_espera' | 'cancelada'
>;

/** Tipo de documento que a turma pede na matrícula. */
export interface DocumentoDaTurma {
  slug: string;
  nome: string;
  reaproveitavel: boolean;
}

export interface MatriculaResumo {
  id: string;
  protocolo: string;
  projetoSlug: string;
  projeto: string;
  turmaId: string;
  turma: string;
  /** Nome de quem vai fazer as aulas. */
  aluno: string;
  /** A matrícula é de um dependente de quem a fez. */
  paraDependente: boolean;
  status: StatusMatricula;
  /** ISO */
  criadaEm: string;
  /** ISO; fim dos 7 dias para os documentos, quando o prazo está correndo. */
  prazoEm?: string;
  /** ISO; a vaga abriu na fila e quem matriculou confirma até aqui. */
  filaConfirmarAte?: string;
  posicaoEspera?: number;
}

export interface MatriculaDetalhe extends MatriculaResumo {
  diasSemana: string[];
  horario: string;
  local: string;
  faixaEtaria: string;
  documentos: DocumentoExigido[];
  /** Ainda recebe documentos (não foi cancelada). */
  podeEnviar: boolean;
  linhaDoTempo: EventoLinhaDoTempo[];
}

export interface MatriculaCriada {
  id: string;
  protocolo: string;
  status: StatusMatricula;
  posicaoEspera?: number;
}

/** Linha da lista de matrículas de uma turma no painel. */
export interface MatriculaAdmin {
  id: string;
  protocolo: string;
  turmaId: string;
  turma: string;
  aluno: string;
  /** Idade hoje, em anos completos. */
  idade: number;
  paraDependente: boolean;
  responsavel: string;
  responsavelEmail: string;
  responsavelTelefone: string | null;
  status: StatusMatricula;
  /** ISO */
  criadaEm: string;
  /** ISO */
  prazoEm?: string;
  /** ISO */
  filaConfirmarAte?: string;
  posicaoEspera?: number;
  documentos: DocumentoExigido[];
}
