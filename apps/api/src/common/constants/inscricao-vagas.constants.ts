import { InscricaoStatus } from '@prisma/client';

// Fonte única da verdade para contagem de vagas: evita divergência entre vitrine e transação de inscrição.
// Toda inscrição ativa fora da fila ocupa vaga (inclusive a equipe ainda incompleta, que tem 7 dias para fechar).
export const STATUS_QUE_OCUPAM_VAGA: InscricaoStatus[] = [
  InscricaoStatus.AGUARDANDO_EQUIPE,
  InscricaoStatus.AGUARDANDO_AUTORIZACAO,
  InscricaoStatus.PENDENTE_DOCUMENTOS,
  InscricaoStatus.EM_ANALISE,
  InscricaoStatus.CONFIRMADA,
];

/** Inscrições que ainda valem (ocupando vaga ou na fila): usadas para não inscrever a mesma pessoa duas vezes. */
export const STATUS_ATIVOS: InscricaoStatus[] = [...STATUS_QUE_OCUPAM_VAGA, InscricaoStatus.LISTA_ESPERA];
