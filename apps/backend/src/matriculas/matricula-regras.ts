import type { MatriculaStatus } from '@prisma/client';
import type { DocumentoExigido, StatusMatricula } from '@festival-de-verao/shared-types';
import { calcularIdadeExataEmData } from '../common/utils/idade.util';
import { novoPrazo } from '../inscricoes/inscricao-regras';

/** Regras da matrícula sem banco: vaga, idade, status e prazo. Prazo (7 dias) e fila (48 h) são os do Festival. */

/** Toda matrícula ativa fora da fila ocupa vaga (inclusive a que ainda espera documentos). */
export const STATUS_MATRICULA_OCUPA_VAGA: MatriculaStatus[] = ['PENDENTE_DOCUMENTOS', 'EM_ANALISE', 'CONFIRMADA'];

/** Matrículas que ainda valem: a mesma pessoa não entra duas vezes na turma. */
export const STATUS_MATRICULA_ATIVOS: MatriculaStatus[] = [...STATUS_MATRICULA_OCUPA_VAGA, 'LISTA_ESPERA'];

export function statusApi(status: MatriculaStatus): StatusMatricula {
  return status.toLowerCase() as StatusMatricula;
}

/**
 * Idade de hoje (aniversário exato: turma é contínua, não tem "ano da prova") dentro da faixa da turma. Devolve a
 * mensagem de erro ou null quando cabe.
 */
export function cabeNaTurma(
  nome: string,
  nascimento: Date,
  turma: { idadeMinima: number | null; idadeMaxima: number | null },
  agora: Date,
): string | null {
  const idade = calcularIdadeExataEmData(nascimento, agora);
  if (turma.idadeMinima !== null && idade < turma.idadeMinima) {
    return `${nome} não tem a idade mínima da turma (${turma.idadeMinima} anos).`;
  }
  if (turma.idadeMaxima !== null && idade > turma.idadeMaxima) {
    return `${nome} passa da idade máxima da turma (${turma.idadeMaxima} anos).`;
  }
  return null;
}

const FIXOS: MatriculaStatus[] = ['CANCELADA', 'LISTA_ESPERA'];

/** Status a partir dos documentos exigidos (fila e cancelamento são decididos fora daqui). */
export function calcularStatusMatricula(
  atual: MatriculaStatus,
  documentos: DocumentoExigido['status'][],
): MatriculaStatus {
  if (FIXOS.includes(atual)) return atual;
  if (documentos.some((d) => d === 'pendente' || d === 'recusado')) return 'PENDENTE_DOCUMENTOS';
  if (documentos.some((d) => d === 'em_analise')) return 'EM_ANALISE';
  return 'CONFIRMADA';
}

/**
 * O prazo de 7 dias só corre enquanto faltam documentos. Continua o mesmo enquanto faltam; volta a ser de 7 dias quando a
 * matrícula volta a pedir documento (recusa depois da análise) ou sai da fila. Esperando confirmar a vaga, não corre.
 */
export function prazoMatricula(
  anterior: MatriculaStatus,
  novo: MatriculaStatus,
  prazoAtual: Date | null,
  agora: Date,
  esperandoConfirmarFila: boolean,
): Date | null {
  if (esperandoConfirmarFila || novo !== 'PENDENTE_DOCUMENTOS') return null;
  if (anterior === 'PENDENTE_DOCUMENTOS' && prazoAtual) return prazoAtual;
  return novoPrazo(agora);
}
