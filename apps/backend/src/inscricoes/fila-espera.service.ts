import { Injectable } from '@nestjs/common';
import { InscricaoStatus, Prisma } from '@festival-de-verao/database';
import {
  calcularProximoStatusInscricaoOcupandoVaga,
  listarDocumentosObrigatoriosInscricao,
} from '../common/utils/documentos-obrigatorios.util';

export interface InscricaoPromovidaResumo {
  inscricaoId: string;
  protocolo: string;
  novoStatus: InscricaoStatus;
}

@Injectable()
export class FilaEsperaService {
  /**
   * Promove até `quantidadeMaxima` inscrições em LISTA_DE_ESPERA (ordenadas por createdAt ASC, id ASC)
   * dentro da transação já travada da categoria/modalidade, preservando o estado real dos documentos.
   */
  async promoverProximos(
    tx: Prisma.TransactionClient,
    categoriaId: string,
    quantidadeMaxima: number,
  ): Promise<InscricaoPromovidaResumo[]> {
    if (!Number.isInteger(quantidadeMaxima) || quantidadeMaxima <= 0) {
      return [];
    }

    const candidatos = await tx.inscricao.findMany({
      where: {
        categoriaId,
        status: InscricaoStatus.LISTA_DE_ESPERA,
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: quantidadeMaxima,
      include: {
        categoria: {
          select: {
            exigeDeclaracaoCategoria: true,
          },
        },
        integrantes: {
          orderBy: { ordem: 'asc' },
          select: {
            id: true,
            isMenorIdade: true,
          },
        },
        documentos: {
          select: {
            alvoChave: true,
            tipo: true,
            status: true,
          },
        },
      },
    });

    if (candidatos.length === 0) {
      return [];
    }

    const promovidas: InscricaoPromovidaResumo[] = [];

    for (const candidato of candidatos) {
      const requisitos = listarDocumentosObrigatoriosInscricao({
        representanteNaEquipe: candidato.representanteNaEquipe,
        exigeDeclaracaoCategoria: candidato.categoria.exigeDeclaracaoCategoria,
        integrantes: candidato.integrantes,
      });

      const novoStatus = calcularProximoStatusInscricaoOcupandoVaga(
        requisitos,
        candidato.documentos,
      );

      await tx.inscricao.update({
        where: { id: candidato.id },
        data: { status: novoStatus },
      });

      promovidas.push({
        inscricaoId: candidato.id,
        protocolo: candidato.protocolo,
        novoStatus,
      });
    }

    return promovidas;
  }
}
