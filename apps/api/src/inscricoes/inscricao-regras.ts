import type {
  DocumentoPessoaStatus,
  InscricaoStatus,
  IntegranteSituacao,
} from '@prisma/client';
import type { DocumentoExigido } from '@festival-de-verao/shared-types';
import { calcularIdadeEsportivaPorAno } from '../common/utils/idade.util';

/** Regras da inscrição sem banco: status, prazo, idade e documentos exigidos. */

export const PRAZO_DIAS = 7;
export const FILA_CONFIRMAR_HORAS = 48;
const DIA_MS = 24 * 60 * 60 * 1000;

/** Fim dos 7 dias contados a partir de agora. */
export function novoPrazo(agora: Date): Date {
  return new Date(agora.getTime() + PRAZO_DIAS * DIA_MS);
}

/** Até quando quem estava na fila pode confirmar a vaga que abriu. */
export function limiteConfirmacaoFila(agora: Date): Date {
  return new Date(agora.getTime() + FILA_CONFIRMAR_HORAS * 60 * 60 * 1000);
}

/**
 * Idade esportiva (só o ano conta, como no regulamento) dentro da faixa da categoria. Devolve a mensagem de erro ou
 * null quando cabe.
 */
export function cabeNaCategoria(
  nome: string,
  nascimento: Date,
  categoria: { idadeMinima: number | null; idadeMaxima: number | null },
  anoReferencia: number,
): string | null {
  const idade = calcularIdadeEsportivaPorAno(nascimento, anoReferencia);
  if (categoria.idadeMinima !== null && idade < categoria.idadeMinima) {
    return `${nome} não tem a idade mínima da categoria (${categoria.idadeMinima} anos em ${anoReferencia}).`;
  }
  if (categoria.idadeMaxima !== null && idade > categoria.idadeMaxima) {
    return `${nome} passa da idade máxima da categoria (${categoria.idadeMaxima} anos em ${anoReferencia}).`;
  }
  return null;
}

export interface TipoExigido {
  id: string;
  slug: string;
  nome: string;
  reaproveitavel: boolean;
}

export interface DocumentoDaPessoa {
  id: string;
  tipoId: string;
  escopo: string;
  status: DocumentoPessoaStatus;
  motivoRecusa: string | null;
}

const STATUS_DOC = {
  APROVADO: 'aprovado',
  EM_ANALISE: 'em_analise',
  RECUSADO: 'recusado',
} as const;

/**
 * Situação de cada documento que a modalidade pede para um integrante. Reaproveitável vale o do perfil; o que não é
 * reaproveitável só vale se foi enviado para esta inscrição.
 */
export function documentosExigidos(
  tipos: TipoExigido[],
  documentosDaPessoa: DocumentoDaPessoa[],
  inscricaoId: string,
): DocumentoExigido[] {
  return tipos.map((t) => {
    const escopo = t.reaproveitavel ? 'PERFIL' : inscricaoId;
    const doc = documentosDaPessoa.find(
      (d) => d.tipoId === t.id && d.escopo === escopo,
    );
    const base = {
      tipoSlug: t.slug,
      tipo: t.nome,
      reaproveitavel: t.reaproveitavel,
    };
    if (!doc) return { ...base, status: 'pendente' as const };
    return {
      ...base,
      status: STATUS_DOC[doc.status],
      ...(doc.status === 'RECUSADO' && doc.motivoRecusa
        ? { motivo: doc.motivoRecusa }
        : {}),
      documentoId: doc.id,
    };
  });
}

export interface EntradaStatus {
  atual: InscricaoStatus;
  atletasMin: number;
  integrantes: { situacao: IntegranteSituacao }[];
  /** Situação de todos os documentos exigidos de todos os integrantes. */
  documentos: DocumentoExigido['status'][];
}

const STATUS_FIXOS: InscricaoStatus[] = ['CANCELADA', 'RECUSADA', 'LISTA_ESPERA'];

/** Status da inscrição a partir da equipe e dos documentos (a fila e o fim são decididos fora daqui). */
export function calcularStatus(e: EntradaStatus): InscricaoStatus {
  if (STATUS_FIXOS.includes(e.atual)) return e.atual;
  if (e.integrantes.length < e.atletasMin) return 'AGUARDANDO_EQUIPE';
  if (e.integrantes.some((i) => i.situacao === 'AGUARDANDO_AUTORIZACAO')) {
    return 'AGUARDANDO_AUTORIZACAO';
  }
  if (e.documentos.some((d) => d === 'pendente' || d === 'recusado')) {
    return 'PENDENTE_DOCUMENTOS';
  }
  if (e.documentos.some((d) => d === 'em_analise')) return 'EM_ANALISE';
  return 'CONFIRMADA';
}

export const COM_PRAZO: InscricaoStatus[] = [
  'AGUARDANDO_EQUIPE',
  'AGUARDANDO_AUTORIZACAO',
  'PENDENTE_DOCUMENTOS',
];

/**
 * Prazo depois de uma mudança de status. Só corre antes da análise; ao voltar da análise (documento recusado) ou sair
 * de um status sem prazo (fila), começa outro de 7 dias. Entre etapas antes da análise, o prazo não muda.
 */
export function prazoAposMudanca(
  anterior: InscricaoStatus,
  novo: InscricaoStatus,
  prazoAtual: Date | null,
  agora: Date,
): Date | null {
  if (!COM_PRAZO.includes(novo)) return null;
  if (COM_PRAZO.includes(anterior) && prazoAtual) return prazoAtual;
  return novoPrazo(agora);
}
