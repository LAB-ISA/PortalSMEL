import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AdminRole,
  DocumentoStatus,
  DocumentoTipo,
  InscricaoStatus,
} from '@prisma/client';
import * as fs from 'fs';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { StorageService } from '../common/storage/storage.service';
import {
  ALVO_REPRESENTANTE,
  calcularProximoStatusInscricaoOcupandoVaga,
  listarDocumentosObrigatoriosInscricao,
} from '../common/utils/documentos-obrigatorios.util';
import { PrismaService } from '../prisma/prisma.service';
import { AvaliarDocumentoDto } from './dtos/avaliar-documento.dto';
import { UploadDocumentoDto } from './dtos/upload-documento.dto';

export interface DocumentoResumoResponse {
  id: string;
  inscricaoId: string;
  integranteId: string | null;
  alvoChave: string;
  tipo: DocumentoTipo;
  mimeType: string;
  tamanhoBytes: number;
  status: DocumentoStatus;
  motivoRecusa: string | null;
  avaliadoPorId: string | null;
  avaliadoEm: Date | null;
  updatedAt: Date;
}

export interface DocumentoOperacaoResponse {
  documento: DocumentoResumoResponse;
  statusInscricao: InscricaoStatus;
}

export interface ArquivoStreamResponse {
  stream: fs.ReadStream;
  mimeType: string;
  nomeDownload: string;
}

const EXTENSAO_POR_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

const DOCUMENTO_RESUMO_SELECT = {
  id: true,
  inscricaoId: true,
  integranteId: true,
  alvoChave: true,
  tipo: true,
  mimeType: true,
  tamanhoBytes: true,
  status: true,
  motivoRecusa: true,
  avaliadoPorId: true,
  avaliadoEm: true,
  updatedAt: true,
};

@Injectable()
export class DocumentosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
  ) {}

  async enviarDocumento(
    userId: string,
    inscricaoId: string,
    dto: UploadDocumentoDto,
    buffer: Buffer | undefined,
  ): Promise<DocumentoOperacaoResponse> {
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException('Envie o arquivo do documento.');
    }

    const alvoChave = dto.alvoChave.trim();
    const previa = await this.prisma.inscricao.findUnique({
      where: { id: inscricaoId },
      select: {
        id: true,
        userId: true,
        status: true,
        representanteNaEquipe: true,
        categoria: {
          select: { exigeDeclaracaoCategoria: true },
        },
        integrantes: {
          orderBy: { ordem: 'asc' },
          select: { id: true, isMenorIdade: true },
        },
      },
    });

    if (!previa) {
      throw new NotFoundException('Inscrição não encontrada.');
    }
    if (previa.userId !== userId) {
      throw new ForbiddenException(
        'Você não tem permissão para enviar documentos desta inscrição.',
      );
    }
    if (previa.status === InscricaoStatus.CANCELADA) {
      throw new BadRequestException(
        'Não é possível enviar documentos para uma inscrição cancelada.',
      );
    }

    this.garantirRequisitoValido(previa, alvoChave, dto.tipo);

    const salvo = await this.storageService.salvarArquivo(buffer);
    let caminhoAntigo: string | null = null;

    try {
      const resultado = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM inscricoes WHERE id = ${inscricaoId} FOR UPDATE`;

        const inscricao = await tx.inscricao.findUnique({
          where: { id: inscricaoId },
          select: {
            id: true,
            userId: true,
            status: true,
            representanteNaEquipe: true,
            categoria: {
              select: { exigeDeclaracaoCategoria: true },
            },
            integrantes: {
              orderBy: { ordem: 'asc' },
              select: { id: true, isMenorIdade: true },
            },
            documentos: {
              select: {
                id: true,
                alvoChave: true,
                tipo: true,
                status: true,
                caminhoArquivo: true,
              },
            },
          },
        });

        if (!inscricao) {
          throw new NotFoundException('Inscrição não encontrada.');
        }
        if (inscricao.userId !== userId) {
          throw new ForbiddenException(
            'Você não tem permissão para enviar documentos desta inscrição.',
          );
        }
        if (inscricao.status === InscricaoStatus.CANCELADA) {
          throw new BadRequestException(
            'Não é possível enviar documentos para uma inscrição cancelada.',
          );
        }

        const requisitos = this.garantirRequisitoValido(
          inscricao,
          alvoChave,
          dto.tipo,
        );

        const existente = inscricao.documentos.find(
          (doc) => doc.alvoChave === alvoChave && doc.tipo === dto.tipo,
        );
        if (existente) {
          caminhoAntigo = existente.caminhoArquivo;
        }

        const integranteId =
          alvoChave === ALVO_REPRESENTANTE ? null : alvoChave;

        const documento = await tx.documentoInscricao.upsert({
          where: {
            inscricaoId_alvoChave_tipo: {
              inscricaoId,
              alvoChave,
              tipo: dto.tipo,
            },
          },
          update: {
            integranteId,
            caminhoArquivo: salvo.caminhoArquivo,
            mimeType: salvo.mimeType,
            tamanhoBytes: salvo.tamanhoBytes,
            status: DocumentoStatus.PENDENTE,
            motivoRecusa: null,
            avaliadoPorId: null,
            avaliadoEm: null,
          },
          create: {
            inscricaoId,
            integranteId,
            alvoChave,
            tipo: dto.tipo,
            caminhoArquivo: salvo.caminhoArquivo,
            mimeType: salvo.mimeType,
            tamanhoBytes: salvo.tamanhoBytes,
            status: DocumentoStatus.PENDENTE,
          },
          select: DOCUMENTO_RESUMO_SELECT,
        });

        let statusInscricao: InscricaoStatus = inscricao.status;

        // Nunca promover inscrição em LISTA_DE_ESPERA ao enviar documento (previne furo de fila)
        if (inscricao.status !== InscricaoStatus.LISTA_DE_ESPERA) {
          const documentosAtualizados = [
            ...inscricao.documentos.filter(
              (doc) => !(doc.alvoChave === alvoChave && doc.tipo === dto.tipo),
            ),
            {
              alvoChave,
              tipo: dto.tipo,
              status: DocumentoStatus.PENDENTE,
            },
          ];

          statusInscricao = calcularProximoStatusInscricaoOcupandoVaga(
            requisitos,
            documentosAtualizados,
          );

          if (statusInscricao !== inscricao.status) {
            await tx.inscricao.update({
              where: { id: inscricaoId },
              data: { status: statusInscricao },
            });
          }
        }

        return { documento, statusInscricao };
      });

      if (caminhoAntigo && caminhoAntigo !== salvo.caminhoArquivo) {
        await this.storageService.excluirArquivos([caminhoAntigo]);
      }

      return resultado;
    } catch (error) {
      await this.storageService.excluirArquivos([salvo.caminhoArquivo]);
      throw error;
    }
  }

  async obterArquivoParaRepresentante(
    userId: string,
    inscricaoId: string,
    documentoId: string,
  ): Promise<ArquivoStreamResponse> {
    const doc = await this.prisma.documentoInscricao.findUnique({
      where: { id: documentoId },
      select: {
        id: true,
        tipo: true,
        caminhoArquivo: true,
        mimeType: true,
        inscricao: {
          select: {
            id: true,
            userId: true,
            protocolo: true,
          },
        },
      },
    });

    if (!doc || doc.inscricao.id !== inscricaoId) {
      throw new NotFoundException('Documento não encontrado.');
    }

    if (doc.inscricao.userId !== userId) {
      throw new ForbiddenException(
        'Você não tem permissão para acessar este documento.',
      );
    }

    return this.montarStreamResposta(doc);
  }

  async obterArquivoParaAdmin(
    admin: AuthenticatedAdmin,
    documentoId: string,
  ): Promise<ArquivoStreamResponse> {
    const doc = await this.prisma.documentoInscricao.findUnique({
      where: { id: documentoId },
      select: {
        id: true,
        tipo: true,
        caminhoArquivo: true,
        mimeType: true,
        inscricao: {
          select: {
            protocolo: true,
            categoria: {
              select: {
                modalidade: {
                  select: {
                    coordenadorId: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!doc) {
      throw new NotFoundException('Documento não encontrado.');
    }

    if (
      admin.role === AdminRole.GESTOR_MODALIDADE &&
      doc.inscricao.categoria.modalidade.coordenadorId !== admin.id
    ) {
      throw new ForbiddenException(
        'Você não tem permissão para acessar documentos desta modalidade.',
      );
    }

    return this.montarStreamResposta(doc);
  }

  async avaliarDocumento(
    admin: AuthenticatedAdmin,
    documentoId: string,
    dto: AvaliarDocumentoDto,
  ): Promise<DocumentoOperacaoResponse> {
    let motivoRecusaFinal: string | null = null;

    if (dto.status === DocumentoStatus.RECUSADO) {
      const limpo = (dto.motivoRecusa || '').trim();
      if (limpo.length < 5) {
        throw new BadRequestException(
          'Informe o motivo da recusa com pelo menos 5 caracteres.',
        );
      }
      motivoRecusaFinal = limpo;
    }

    const referencia = await this.prisma.documentoInscricao.findUnique({
      where: { id: documentoId },
      select: {
        id: true,
        inscricaoId: true,
        inscricao: {
          select: {
            categoria: {
              select: {
                modalidade: {
                  select: { coordenadorId: true },
                },
              },
            },
          },
        },
      },
    });

    if (!referencia) {
      throw new NotFoundException('Documento não encontrado.');
    }

    if (
      admin.role === AdminRole.GESTOR_MODALIDADE &&
      referencia.inscricao.categoria.modalidade.coordenadorId !== admin.id
    ) {
      throw new ForbiddenException(
        'Você não tem permissão para avaliar documentos desta modalidade.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM inscricoes WHERE id = ${referencia.inscricaoId} FOR UPDATE`;

      const atual = await tx.documentoInscricao.findUnique({
        where: { id: documentoId },
        select: {
          id: true,
          alvoChave: true,
          tipo: true,
          inscricao: {
            select: {
              id: true,
              status: true,
              representanteNaEquipe: true,
              categoria: {
                select: {
                  exigeDeclaracaoCategoria: true,
                  modalidade: {
                    select: { coordenadorId: true },
                  },
                },
              },
              integrantes: {
                orderBy: { ordem: 'asc' },
                select: { id: true, isMenorIdade: true },
              },
              documentos: {
                select: {
                  id: true,
                  alvoChave: true,
                  tipo: true,
                  status: true,
                },
              },
            },
          },
        },
      });

      if (!atual) {
        throw new NotFoundException('Documento não encontrado.');
      }

      if (
        admin.role === AdminRole.GESTOR_MODALIDADE &&
        atual.inscricao.categoria.modalidade.coordenadorId !== admin.id
      ) {
        throw new ForbiddenException(
          'Você não tem permissão para avaliar documentos desta modalidade.',
        );
      }

      if (atual.inscricao.status === InscricaoStatus.CANCELADA) {
        throw new BadRequestException(
          'Não é possível avaliar documentos de uma inscrição cancelada.',
        );
      }

      const avaliado = await tx.documentoInscricao.update({
        where: { id: documentoId },
        data: {
          status: dto.status,
          motivoRecusa: motivoRecusaFinal,
          avaliadoPorId: admin.id,
          avaliadoEm: new Date(),
        },
        select: DOCUMENTO_RESUMO_SELECT,
      });

      let statusInscricao: InscricaoStatus = atual.inscricao.status;

      if (atual.inscricao.status !== InscricaoStatus.LISTA_DE_ESPERA) {
        const requisitos = listarDocumentosObrigatoriosInscricao({
          representanteNaEquipe: atual.inscricao.representanteNaEquipe,
          exigeDeclaracaoCategoria:
            atual.inscricao.categoria.exigeDeclaracaoCategoria,
          integrantes: atual.inscricao.integrantes,
        });

        const docsAtualizados = atual.inscricao.documentos.map((doc) =>
          doc.id === documentoId ? { ...doc, status: dto.status } : doc,
        );

        statusInscricao = calcularProximoStatusInscricaoOcupandoVaga(
          requisitos,
          docsAtualizados,
        );

        if (statusInscricao !== atual.inscricao.status) {
          await tx.inscricao.update({
            where: { id: atual.inscricao.id },
            data: { status: statusInscricao },
          });
        }
      }

      return {
        documento: avaliado,
        statusInscricao,
      };
    });
  }

  private garantirRequisitoValido(
    inscricao: {
      representanteNaEquipe: boolean;
      categoria: { exigeDeclaracaoCategoria: boolean };
      integrantes: Array<{ id: string; isMenorIdade: boolean }>;
    },
    alvoChave: string,
    tipo: DocumentoTipo,
  ) {
    const requisitos = listarDocumentosObrigatoriosInscricao({
      representanteNaEquipe: inscricao.representanteNaEquipe,
      exigeDeclaracaoCategoria: inscricao.categoria.exigeDeclaracaoCategoria,
      integrantes: inscricao.integrantes,
    });

    const valido = requisitos.some(
      (req) => req.alvoChave === alvoChave && req.tipo === tipo,
    );

    if (!valido) {
      throw new BadRequestException(
        'Este documento não faz parte da lista de documentos obrigatórios desta inscrição.',
      );
    }

    return requisitos;
  }

  private montarStreamResposta(doc: {
    tipo: DocumentoTipo;
    caminhoArquivo: string;
    mimeType: string;
    inscricao: { protocolo: string };
  }): ArquivoStreamResponse {
    const stream = this.storageService.abrirStreamLeitura(doc.caminhoArquivo);
    const ext = EXTENSAO_POR_MIME[doc.mimeType] || '';
    const protocoloSeguro = doc.inscricao.protocolo.replace(
      /[^A-Za-z0-9_-]/g,
      '',
    );
    return {
      stream,
      mimeType: doc.mimeType,
      nomeDownload: `${protocoloSeguro}-${doc.tipo.toLowerCase()}${ext}`,
    };
  }
}
