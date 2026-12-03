import { InscricaoStatus } from '@prisma/client';

// Fonte única da verdade para contagem de vagas: evita divergência entre vitrine e transação de inscrição
export const STATUS_QUE_OCUPAM_VAGA: InscricaoStatus[] = [
  InscricaoStatus.PENDENTE_DOCUMENTOS,
  InscricaoStatus.PENDENTE_ANALISE,
  InscricaoStatus.PENDENTE_CORRECAO,
  InscricaoStatus.CONFIRMADA,
];
