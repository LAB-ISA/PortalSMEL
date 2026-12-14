/** Pesquisa de satisfação depois da prova e o resumo do painel. */

export const NOTA_AVALIACAO_MIN = 1;
export const NOTA_AVALIACAO_MAX = 5;
export const COMENTARIO_AVALIACAO_MAX = 1000;

export interface AvaliacaoInscricao {
  nota: number;
  comentario: string | null;
  /** ISO */
  criadaEm: string;
}

export interface ComentarioAvaliacao {
  nota: number;
  comentario: string;
  categoria: string;
  /** ISO */
  criadaEm: string;
}

export interface ResumoAvaliacoesModalidade {
  modalidadeId: string;
  modalidade: string;
  total: number;
  /** Uma casa decimal; null sem respostas. */
  media: number | null;
  /** Quantas notas 1, 2, 3, 4 e 5 (índice 0 = nota 1). */
  distribuicao: [number, number, number, number, number];
  /** Os mais recentes primeiro (até 30). */
  comentarios: ComentarioAvaliacao[];
}

export interface ResumoAvaliacoes {
  total: number;
  media: number | null;
  /** Inscrições com presença marcada no check-in: quem pode responder. */
  presentes: number;
  modalidades: ResumoAvaliacoesModalidade[];
}
