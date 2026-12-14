// Inscrição no Festival (etapa 3): o que a API devolve para o cidadão.

import type { AvaliacaoInscricao } from './avaliacoes';

export type StatusInscricao =
  | 'aguardando_equipe'
  | 'aguardando_autorizacao'
  | 'pendente_documentos'
  | 'em_analise'
  | 'confirmada'
  | 'lista_espera'
  | 'recusada'
  | 'cancelada';

export type SituacaoIntegrante = 'confirmado' | 'falta_autorizacao';

export type StatusDocumentoExigido = 'aprovado' | 'em_analise' | 'recusado' | 'pendente';

export interface DocumentoExigido {
  tipoSlug: string;
  tipo: string;
  reaproveitavel: boolean;
  status: StatusDocumentoExigido;
  motivo?: string;
  documentoId?: string;
}

export interface IntegranteResumo {
  id: string;
  nome: string;
  situacao: SituacaoIntegrante;
  /** É quem fez a inscrição (e compete). */
  responsavel: boolean;
  /** Menor sem conta, autorizado pelo responsável legal por link. */
  menor: boolean;
  /** Dependente do responsável da inscrição. */
  dependente: boolean;
  /** Quem está vendo pode enviar os documentos deste integrante. */
  podeEnviar: boolean;
  documentos: DocumentoExigido[];
}

export interface InscricaoResumo {
  id: string;
  protocolo: string;
  eventoSlug: string;
  modalidadeSlug: string;
  modalidade: string;
  categoriaId: string;
  categoria: string;
  status: StatusInscricao;
  /** ISO */
  criadaEm: string;
  /** ISO; fim dos 7 dias, quando o prazo está correndo. */
  prazoEm?: string;
  /** ISO; a vaga abriu na fila e o responsável confirma até aqui. */
  filaConfirmarAte?: string;
  posicaoEspera?: number;
  equipe?: string;
  souResponsavel: boolean;
}

export interface EventoLinhaDoTempo {
  /** ISO */
  data: string;
  titulo: string;
  descricao?: string;
}

export interface InscricaoDetalhe extends InscricaoResumo {
  formato: 'individual' | 'dupla' | 'equipe';
  atletasMin: number;
  atletasMax: number;
  /** Só para o responsável, em dupla ou equipe ainda aberta. */
  conviteToken?: string;
  integrantes: IntegranteResumo[];
  linhaDoTempo: EventoLinhaDoTempo[];
  /** Nome do evento (para o certificado). */
  evento: string;
  /** Confirmada e com presença marcada no check-in: libera o certificado e a pesquisa de satisfação. */
  presente: boolean;
  /** Resposta da pesquisa de satisfação (uma por inscrição, dada pelo responsável). */
  avaliacao: AvaliacaoInscricao | null;
}

export interface InscricaoCriada {
  id: string;
  protocolo: string;
  status: StatusInscricao;
  posicaoEspera?: number;
  conviteToken?: string;
}

export interface ConviteResumo {
  responsavel: string;
  equipe?: string;
  prova: string;
  data: string;
  local: string;
  membros: string[];
  vagasRestantes: number;
  atletasMin: number;
  atletasMax: number;
  idadeMinima: number | null;
  idadeMaxima: number | null;
}

export interface AutorizacaoResumo {
  atleta: string;
  idade: number;
  prova: string;
  equipe?: string;
  data: string;
  local: string;
  responsavelNome?: string;
  documentos: DocumentoExigido[];
}
