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
  PresencaStatus,
  Prisma,
} from '@prisma/client';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { STATUS_QUE_OCUPAM_VAGA } from '../common/constants/inscricao-vagas.constants';
import { StorageService } from '../common/storage/storage.service';
import { limparCpf } from '../common/utils/cpf.util';
import {
  ALVO_REPRESENTANTE,
  listarDocumentosObrigatoriosInscricao,
} from '../common/utils/documentos-obrigatorios.util';
import { PrismaService } from '../prisma/prisma.service';
import { AdminCancelarInscricaoDto } from './dtos/admin-cancelar-inscricao.dto';
import { AdminListarInscricoesQueryDto } from './dtos/admin-listar-inscricoes.query.dto';
import { AtualizarPresencaDto } from './dtos/atualizar-presenca.dto';
import {
  FilaEsperaService,
  InscricaoPromovidaResumo,
} from './fila-espera.service';

const TRES_DIAS_MS = 3 * 24 * 60 * 60 * 1000;
const UM_DIA_MS = 24 * 60 * 60 * 1000;

const STATUS_PENDENTES_DIAS: ReadonlySet<InscricaoStatus> = new Set([
  InscricaoStatus.PENDENTE_DOCUMENTOS,
  InscricaoStatus.PENDENTE_ANALISE,
  InscricaoStatus.PENDENTE_CORRECAO,
]);

export interface DashboardResumoResponse {
  totalModalidades: number;
  totalCategorias: number;
  totalVagasOfertadas: number;
  vagasOcupadas: number;
  vagasDisponiveis: number;
  pendenteDocumentosMaisDe3Dias: number;
  porStatus: Record<InscricaoStatus, number>;
}

export interface InscricaoAdminItemResponse {
  id: string;
  protocolo: string;
  status: InscricaoStatus;
  presencaDia: PresencaStatus;
  diasPendente: number;
  posicaoFilaEspera: number | null;
  representanteNaEquipe: boolean;
  representanteCpf: string;
  representanteTelefone: string;
  representante: {
    id: string;
    nomeCompleto: string;
    email: string;
    cpf: string;
  };
  nomeEquipe: string | null;
  motivoCancelamento: string | null;
  canceladaEm: Date | null;
  createdAt: Date;
  updatedAt: Date;
  modalidade: {
    id: string;
    nome: string;
    slug: string;
  };
  categoria: {
    id: string;
    nome: string;
    slug: string;
    atletasMin: number;
    atletasMax: number;
    limiteVagas: number;
    exigeDeclaracaoCategoria: boolean;
  };
  integrantes: Array<{
    id: string;
    ordem: number;
    nomeCompleto: string;
    cpf: string;
    dataNascimento: Date;
    telefoneContato: string;
    emailContato: string;
    endereco: string;
    isMenorIdade: boolean;
    responsavelNome: string | null;
    responsavelCpf: string | null;
  }>;
  requisitosDocumentais: Array<{
    alvoChave: string;
    alvoNome: string;
    tipo: DocumentoTipo;
    obrigatorio: boolean;
    documento: {
      id: string;
      status: DocumentoStatus;
      mimeType: string;
      tamanhoBytes: number;
      motivoRecusa: string | null;
      avaliadoPorId: string | null;
      avaliadoEm: Date | null;
      updatedAt: Date;
    } | null;
  }>;
}

export interface CancelarAdminResponse {
  id: string;
  protocolo: string;
  status: InscricaoStatus;
  motivoCancelamento: string | null;
  canceladaEm: Date | null;
  inscricoesPromovidas: InscricaoPromovidaResumo[];
}

export interface AtualizarPresencaResponse {
  id: string;
  protocolo: string;
  status: InscricaoStatus;
  presencaDia: PresencaStatus;
}

@Injectable()
export class AdminInscricoesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly filaEsperaService: FilaEsperaService,
    private readonly storageService: StorageService,
  ) {}

  async obterResumoDashboard(
    admin: AuthenticatedAdmin,
  ): Promise<DashboardResumoResponse> {
    const filtroModalidade: Prisma.ModalidadeWhereInput =
      admin.role === AdminRole.GESTOR_MODALIDADE
        ? { coordenadorId: admin.id }
        : {};

    const modalidades = await this.prisma.modalidade.findMany({
      where: filtroModalidade,
      select: {
        id: true,
        categorias: {
          select: {
            id: true,
            limiteVagas: true,
            inscricoes: {
              select: {
                status: true,
                createdAt: true,
              },
            },
          },
        },
      },
    });

    const limiteTresDias = Date.now() - TRES_DIAS_MS;
    const ocupamSet = new Set<InscricaoStatus>(STATUS_QUE_OCUPAM_VAGA);

    const porStatus: Record<InscricaoStatus, number> = {
      PENDENTE_DOCUMENTOS: 0,
      PENDENTE_ANALISE: 0,
      PENDENTE_CORRECAO: 0,
      CONFIRMADA: 0,
      LISTA_DE_ESPERA: 0,
      CANCELADA: 0,
    };

    let totalCategorias = 0;
    let totalVagasOfertadas = 0;
    let vagasOcupadas = 0;
    let vagasDisponiveis = 0;
    let pendenteDocumentosMaisDe3Dias = 0;

    for (const mod of modalidades) {
      for (const cat of mod.categorias) {
        totalCategorias += 1;
        totalVagasOfertadas += cat.limiteVagas;

        let ocupadasNaCategoria = 0;
        for (const insc of cat.inscricoes) {
          porStatus[insc.status] += 1;
          if (ocupamSet.has(insc.status)) {
            ocupadasNaCategoria += 1;
          }
          if (
            insc.status === InscricaoStatus.PENDENTE_DOCUMENTOS &&
            insc.createdAt.getTime() <= limiteTresDias
          ) {
            pendenteDocumentosMaisDe3Dias += 1;
          }
        }

        vagasOcupadas += ocupadasNaCategoria;
        vagasDisponiveis += Math.max(0, cat.limiteVagas - ocupadasNaCategoria);
      }
    }

    return {
      totalModalidades: modalidades.length,
      totalCategorias,
      totalVagasOfertadas,
      vagasOcupadas,
      vagasDisponiveis,
      pendenteDocumentosMaisDe3Dias,
      porStatus,
    };
  }

  async listarInscricoesAdmin(
    admin: AuthenticatedAdmin,
    query: AdminListarInscricoesQueryDto,
  ): Promise<InscricaoAdminItemResponse[]> {
    const categoriaFiltro: Prisma.CategoriaWhereInput = {};
    const modalidadeFiltro: Prisma.ModalidadeWhereInput = {};

    if (admin.role === AdminRole.GESTOR_MODALIDADE) {
      modalidadeFiltro.coordenadorId = admin.id;
    }
    if (query.modalidadeId) {
      modalidadeFiltro.id = query.modalidadeId;
    }
    if (Object.keys(modalidadeFiltro).length > 0) {
      categoriaFiltro.modalidade = modalidadeFiltro;
    }
    if (query.categoriaId) {
      categoriaFiltro.id = query.categoriaId;
    }

    const where: Prisma.InscricaoWhereInput = {};
    if (Object.keys(categoriaFiltro).length > 0) {
      where.categoria = categoriaFiltro;
    }

    if (query.status) {
      where.status = query.status;
    } else if (query.incluirCanceladas !== true) {
      where.status = { not: InscricaoStatus.CANCELADA };
    }

    const buscaLimpa = query.busca?.trim();
    if (buscaLimpa) {
      const cpfDigitos = limparCpf(buscaLimpa);
      const filtrosBusca: Prisma.InscricaoWhereInput[] = [
        { protocolo: { contains: buscaLimpa } },
        { nomeEquipe: { contains: buscaLimpa } },
        { user: { nomeCompleto: { contains: buscaLimpa } } },
        { integrantes: { some: { nomeCompleto: { contains: buscaLimpa } } } },
      ];

      if (cpfDigitos.length >= 3) {
        filtrosBusca.push(
          { representanteCpf: { contains: cpfDigitos } },
          { integrantes: { some: { cpf: { contains: cpfDigitos } } } },
        );
      }

      where.OR = filtrosBusca;
    }

    const inscricoes = await this.prisma.inscricao.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: {
        user: {
          select: {
            id: true,
            nomeCompleto: true,
            email: true,
            cpf: true,
          },
        },
        categoria: {
          select: {
            id: true,
            nome: true,
            slug: true,
            atletasMin: true,
            atletasMax: true,
            limiteVagas: true,
            exigeDeclaracaoCategoria: true,
            modalidade: {
              select: {
                id: true,
                nome: true,
                slug: true,
              },
            },
          },
        },
        integrantes: {
          orderBy: { ordem: 'asc' },
          select: {
            id: true,
            ordem: true,
            nomeCompleto: true,
            cpf: true,
            dataNascimento: true,
            telefoneContato: true,
            emailContato: true,
            endereco: true,
            isMenorIdade: true,
            responsavelNome: true,
            responsavelCpf: true,
          },
        },
        documentos: {
          select: {
            id: true,
            alvoChave: true,
            tipo: true,
            status: true,
            mimeType: true,
            tamanhoBytes: true,
            motivoRecusa: true,
            avaliadoPorId: true,
            avaliadoEm: true,
            updatedAt: true,
          },
        },
      },
    });

    const categoriasComFila = Array.from(
      new Set(
        inscricoes
          .filter((item) => item.status === InscricaoStatus.LISTA_DE_ESPERA)
          .map((item) => item.categoria.id),
      ),
    );

    const posicoesFila = new Map<string, number>();
    if (categoriasComFila.length > 0) {
      const filas = await this.prisma.inscricao.findMany({
        where: {
          categoriaId: { in: categoriasComFila },
          status: InscricaoStatus.LISTA_DE_ESPERA,
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: { id: true, categoriaId: true },
      });

      const contadores = new Map<string, number>();
      for (const item of filas) {
        const atual = (contadores.get(item.categoriaId) || 0) + 1;
        contadores.set(item.categoriaId, atual);
        posicoesFila.set(item.id, atual);
      }
    }

    const agoraMs = Date.now();

    return inscricoes.map((insc) => {
      const diasPendente = STATUS_PENDENTES_DIAS.has(insc.status)
        ? Math.max(0, Math.floor((agoraMs - insc.createdAt.getTime()) / UM_DIA_MS))
        : 0;

      const mapaNomesAlvo = new Map<string, string>([
        [ALVO_REPRESENTANTE, 'Representante da Equipe'],
      ]);
      for (const intg of insc.integrantes) {
        mapaNomesAlvo.set(intg.id, intg.nomeCompleto);
      }

      const mapaDocs = new Map(
        insc.documentos.map((doc) => [`${doc.alvoChave}::${doc.tipo}`, doc]),
      );

      const requisitos = listarDocumentosObrigatoriosInscricao({
        representanteNaEquipe: insc.representanteNaEquipe,
        exigeDeclaracaoCategoria: insc.categoria.exigeDeclaracaoCategoria,
        integrantes: insc.integrantes.map((i) => ({
          id: i.id,
          isMenorIdade: i.isMenorIdade,
        })),
      }).map((req) => {
        const doc = mapaDocs.get(`${req.alvoChave}::${req.tipo}`);
        return {
          alvoChave: req.alvoChave,
          alvoNome: mapaNomesAlvo.get(req.alvoChave) || req.alvoChave,
          tipo: req.tipo,
          obrigatorio: true,
          documento: doc
            ? {
                id: doc.id,
                status: doc.status,
                mimeType: doc.mimeType,
                tamanhoBytes: doc.tamanhoBytes,
                motivoRecusa: doc.motivoRecusa,
                avaliadoPorId: doc.avaliadoPorId,
                avaliadoEm: doc.avaliadoEm,
                updatedAt: doc.updatedAt,
              }
            : null,
        };
      });

      return {
        id: insc.id,
        protocolo: insc.protocolo,
        status: insc.status,
        presencaDia: insc.presencaDia,
        diasPendente,
        posicaoFilaEspera:
          insc.status === InscricaoStatus.LISTA_DE_ESPERA
            ? (posicoesFila.get(insc.id) ?? null)
            : null,
        representanteNaEquipe: insc.representanteNaEquipe,
        representanteCpf: insc.representanteCpf,
        representanteTelefone: insc.representanteTelefone,
        representante: insc.user,
        nomeEquipe: insc.nomeEquipe,
        motivoCancelamento: insc.motivoCancelamento,
        canceladaEm: insc.canceladaEm,
        createdAt: insc.createdAt,
        updatedAt: insc.updatedAt,
        modalidade: insc.categoria.modalidade,
        categoria: {
          id: insc.categoria.id,
          nome: insc.categoria.nome,
          slug: insc.categoria.slug,
          atletasMin: insc.categoria.atletasMin,
          atletasMax: insc.categoria.atletasMax,
          limiteVagas: insc.categoria.limiteVagas,
          exigeDeclaracaoCategoria: insc.categoria.exigeDeclaracaoCategoria,
        },
        integrantes: insc.integrantes,
        requisitosDocumentais: requisitos,
      };
    });
  }

  async cancelarPorAdmin(
    admin: AuthenticatedAdmin,
    inscricaoId: string,
    dto: AdminCancelarInscricaoDto,
  ): Promise<CancelarAdminResponse> {
    const motivo = dto.motivo.trim();
    if (motivo.length < 5) {
      throw new BadRequestException(
        'O motivo do cancelamento deve ter pelo menos 5 caracteres.',
      );
    }

    const referencia = await this.prisma.inscricao.findUnique({
      where: { id: inscricaoId },
      select: {
        id: true,
        categoriaId: true,
        categoria: {
          select: {
            modalidadeId: true,
            modalidade: {
              select: { coordenadorId: true },
            },
          },
        },
      },
    });

    if (!referencia) {
      throw new NotFoundException('Inscrição não encontrada.');
    }

    if (
      admin.role === AdminRole.GESTOR_MODALIDADE &&
      referencia.categoria.modalidade.coordenadorId !== admin.id
    ) {
      throw new ForbiddenException(
        'Você não tem permissão para cancelar inscrições desta modalidade.',
      );
    }

    const { resposta, caminhosParaExcluir } = await this.prisma.$transaction(
      async (tx) => {
        // Mesma ordem fixa Modalidade -> Categoria de InscricoesService e ModalidadesService
        await tx.$queryRaw`SELECT id FROM modalidades WHERE id = ${referencia.categoria.modalidadeId} FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM categorias WHERE id = ${referencia.categoriaId} FOR UPDATE`;

        const inscricaoAtual = await tx.inscricao.findUnique({
          where: { id: inscricaoId },
          include: {
            categoria: {
              select: {
                id: true,
                limiteVagas: true,
                modalidade: { select: { coordenadorId: true } },
              },
            },
            documentos: {
              select: { caminhoArquivo: true },
            },
          },
        });

        if (!inscricaoAtual) {
          throw new NotFoundException('Inscrição não encontrada.');
        }

        if (
          admin.role === AdminRole.GESTOR_MODALIDADE &&
          inscricaoAtual.categoria.modalidade.coordenadorId !== admin.id
        ) {
          throw new ForbiddenException(
            'Você não tem permissão para cancelar inscrições desta modalidade.',
          );
        }

        if (inscricaoAtual.status === InscricaoStatus.CANCELADA) {
          throw new BadRequestException('Esta inscrição já está cancelada.');
        }

        const ocupavaVaga = STATUS_QUE_OCUPAM_VAGA.includes(
          inscricaoAtual.status,
        );
        const caminhos = inscricaoAtual.documentos.map(
          (doc) => doc.caminhoArquivo,
        );

        await tx.documentoInscricao.deleteMany({
          where: { inscricaoId: inscricaoAtual.id },
        });

        const canceladaEm = new Date();
        const atualizada = await tx.inscricao.update({
          where: { id: inscricaoAtual.id },
          data: {
            status: InscricaoStatus.CANCELADA,
            motivoCancelamento: motivo,
            canceladaEm,
          },
          select: {
            id: true,
            protocolo: true,
            status: true,
            motivoCancelamento: true,
            canceladaEm: true,
          },
        });

        let inscricoesPromovidas: InscricaoPromovidaResumo[] = [];

        if (ocupavaVaga) {
          const vagasOcupadasRestantes = await tx.inscricao.count({
            where: {
              categoriaId: inscricaoAtual.categoria.id,
              status: { in: STATUS_QUE_OCUPAM_VAGA },
            },
          });

          const capacidadeAberta = Math.max(
            0,
            Math.min(
              1,
              inscricaoAtual.categoria.limiteVagas - vagasOcupadasRestantes,
            ),
          );

          if (capacidadeAberta > 0) {
            inscricoesPromovidas =
              await this.filaEsperaService.promoverProximos(
                tx,
                inscricaoAtual.categoria.id,
                capacidadeAberta,
              );
          }
        }

        return {
          resposta: {
            ...atualizada,
            inscricoesPromovidas,
          },
          caminhosParaExcluir: caminhos,
        };
      },
    );

    if (caminhosParaExcluir.length > 0) {
      await this.storageService.excluirArquivos(caminhosParaExcluir);
    }

    return resposta;
  }

  async atualizarPresenca(
    admin: AuthenticatedAdmin,
    inscricaoId: string,
    dto: AtualizarPresencaDto,
  ): Promise<AtualizarPresencaResponse> {
    const inscricao = await this.prisma.inscricao.findUnique({
      where: { id: inscricaoId },
      select: {
        id: true,
        status: true,
        categoria: {
          select: {
            modalidade: {
              select: { coordenadorId: true },
            },
          },
        },
      },
    });

    if (!inscricao) {
      throw new NotFoundException('Inscrição não encontrada.');
    }

    if (
      admin.role === AdminRole.GESTOR_MODALIDADE &&
      inscricao.categoria.modalidade.coordenadorId !== admin.id
    ) {
      throw new ForbiddenException(
        'Você não tem permissão para alterar a presença de inscrições desta modalidade.',
      );
    }

    if (inscricao.status === InscricaoStatus.CANCELADA) {
      throw new BadRequestException(
        'Não é possível registrar presença de uma inscrição cancelada.',
      );
    }

    return this.prisma.inscricao.update({
      where: { id: inscricaoId },
      data: { presencaDia: dto.presencaDia },
      select: {
        id: true,
        protocolo: true,
        status: true,
        presencaDia: true,
      },
    });
  }
}
