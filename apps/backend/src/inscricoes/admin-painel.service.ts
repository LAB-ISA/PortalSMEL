import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  DashboardEventoResumo,
  InscricaoPainelItem,
  PromocaoFilaManualResposta,
  RelatorioEventoAdmin,
  ResumoPendenciasEvento,
  StatusInscricao,
} from '@festival-de-verao/shared-types';
import {
  AdminRole,
  DocumentoPessoaStatus,
  Genero,
  InscricaoStatus,
  PresencaStatus,
  Prisma,
} from '@prisma/client';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { STATUS_QUE_OCUPAM_VAGA } from '../common/constants/inscricao-vagas.constants';
import { calcularIdadeExataEmData } from '../common/utils/idade.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdminAtualizarPresencaDto,
  AdminCancelarInscricaoDto,
  AdminListarInscricoesQueryDto,
  AdminRelatorioEventoQueryDto,
} from './dtos/admin-painel.dto';
import { FilaEsperaService } from './fila-espera.service';
import {
  donoChaveDoIntegrante,
  InscricaoEstadoService,
} from './inscricao-estado.service';
import { FILA_CONFIRMAR_HORAS, limiteConfirmacaoFila } from './inscricao-regras';

const UM_DIA_MS = 24 * 60 * 60 * 1000;
const TRES_DIAS_MS = 3 * UM_DIA_MS;

function mapStatus(s: InscricaoStatus): StatusInscricao {
  return s.toLowerCase() as StatusInscricao;
}

/** Sanitiza células CSV contra formula injection (=, +, -, @, tab, CR). */
function celulaCsv(valor: string | number | null | undefined): string {
  const texto = String(valor ?? '');
  const seguro = /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
  return `"${seguro.replace(/"/g, '""')}"`;
}

@Injectable()
export class AdminPainelService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly estado: InscricaoEstadoService,
    private readonly filaEspera: FilaEsperaService,
  ) {}

  async obterPendenciasPorEvento(
    admin: AuthenticatedAdmin,
  ): Promise<ResumoPendenciasEvento[]> {
    const filtroModalidade: Prisma.ModalidadeWhereInput =
      admin.role === AdminRole.GESTOR_MODALIDADE
        ? { coordenadorId: admin.id }
        : {};

    const [eventos, docsPendentes] = await Promise.all([
      this.prisma.evento.findMany({
        orderBy: [{ destaque: 'desc' }, { dataInicio: 'desc' }],
        select: {
          slug: true,
          destaque: true,
          modalidades: {
            where: filtroModalidade,
            select: {
              categorias: {
                select: {
                  inscricoes: {
                    where: { status: { not: InscricaoStatus.CANCELADA } },
                    select: { status: true },
                  },
                },
              },
            },
          },
        },
      }),
      admin.role === AdminRole.ADMIN
        ? this.prisma.documentoPessoa.count({
            where: { status: DocumentoPessoaStatus.EM_ANALISE },
          })
        : Promise.resolve(0),
    ]);

    const slugDestaque =
      eventos.find((e) => e.destaque)?.slug ?? eventos[0]?.slug ?? null;

    return eventos.map((evento) => {
      let listaEspera = 0;
      let inscricoesTotal = 0;
      for (const mod of evento.modalidades) {
        for (const cat of mod.categorias) {
          for (const insc of cat.inscricoes) {
            inscricoesTotal += 1;
            if (insc.status === InscricaoStatus.LISTA_ESPERA) {
              listaEspera += 1;
            }
          }
        }
      }
      return {
        eventoSlug: evento.slug,
        documentosPendentes: evento.slug === slugDestaque ? docsPendentes : 0,
        listaEspera,
        inscricoesTotal,
      };
    });
  }

  async obterResumoDashboard(
    admin: AuthenticatedAdmin,
    eventoSlug?: string,
  ): Promise<DashboardEventoResumo> {
    const filtroModalidade: Prisma.ModalidadeWhereInput = {};
    if (admin.role === AdminRole.GESTOR_MODALIDADE) {
      filtroModalidade.coordenadorId = admin.id;
    }
    if (eventoSlug?.trim()) {
      filtroModalidade.evento = { slug: eventoSlug.trim() };
    }

    const modalidades = await this.prisma.modalidade.findMany({
      where: filtroModalidade,
      select: {
        id: true,
        categorias: {
          select: {
            id: true,
            limiteVagas: true,
            inscricoes: {
              select: { status: true, createdAt: true },
            },
          },
        },
      },
    });

    const limiteTresDias = Date.now() - TRES_DIAS_MS;
    const ocupamSet = new Set<InscricaoStatus>(STATUS_QUE_OCUPAM_VAGA);
    const porStatus: Record<StatusInscricao, number> = {
      aguardando_equipe: 0,
      aguardando_autorizacao: 0,
      pendente_documentos: 0,
      em_analise: 0,
      confirmada: 0,
      lista_espera: 0,
      recusada: 0,
      cancelada: 0,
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
          porStatus[mapStatus(insc.status)] += 1;
          if (ocupamSet.has(insc.status)) ocupadasNaCategoria += 1;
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
  ): Promise<InscricaoPainelItem[]> {
    const modalidadeFiltro: Prisma.ModalidadeWhereInput = {};
    if (admin.role === AdminRole.GESTOR_MODALIDADE) {
      modalidadeFiltro.coordenadorId = admin.id;
    }
    if (query.eventoSlug?.trim()) {
      modalidadeFiltro.evento = { slug: query.eventoSlug.trim() };
    }

    const where: Prisma.InscricaoWhereInput = {};
    if (Object.keys(modalidadeFiltro).length > 0) {
      where.categoria = { modalidade: modalidadeFiltro };
    }
    if (query.status) {
      where.status = query.status;
    } else if (query.incluirCanceladas !== true) {
      where.status = { not: InscricaoStatus.CANCELADA };
    }

    const inscricoes = await this.prisma.inscricao.findMany({
      where,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        protocolo: true,
        status: true,
        presencaDia: true,
        nomeEquipe: true,
        motivoCancelamento: true,
        createdAt: true,
        user: { select: { nomeCompleto: true, email: true } },
        integrantes: {
          select: {
            userId: true,
            dependenteId: true,
            cpf: true,
            dataNascimento: true,
          },
        },
        categoria: {
          select: {
            id: true,
            nome: true,
            modalidade: {
              select: {
                slug: true,
                nome: true,
                documentos: { select: { tipoId: true } },
              },
            },
          },
        },
      },
    });

    const hoje = new Date();
    const chavesDonos = new Set<string>();
    for (const i of inscricoes) {
      for (const integ of i.integrantes) {
        chavesDonos.add(donoChaveDoIntegrante(integ));
      }
    }

    const docsAprovados = chavesDonos.size
      ? await this.prisma.documentoPessoa.findMany({
          where: {
            donoChave: { in: [...chavesDonos] },
            status: DocumentoPessoaStatus.APROVADO,
          },
          select: { donoChave: true, tipoId: true, escopo: true },
        })
      : [];

    const posPorCategoria = new Map<string, number>();

    return inscricoes.map((i) => {
      let posicaoFilaEspera: number | null = null;
      if (i.status === InscricaoStatus.LISTA_ESPERA) {
        const atual = (posPorCategoria.get(i.categoria.id) ?? 0) + 1;
        posPorCategoria.set(i.categoria.id, atual);
        posicaoFilaEspera = atual;
      }

      const tipos = i.categoria.modalidade.documentos.map((d) => d.tipoId);
      const documentosTotal = tipos.length * Math.max(1, i.integrantes.length);
      let documentosOk = 0;
      for (const integ of i.integrantes) {
        const chave = donoChaveDoIntegrante(integ);
        for (const tipoId of tipos) {
          if (
            docsAprovados.some(
              (d) =>
                d.donoChave === chave &&
                d.tipoId === tipoId &&
                (d.escopo === 'PERFIL' || d.escopo === i.id),
            )
          ) {
            documentosOk += 1;
          }
        }
      }

      const temMenor = i.integrantes.some(
        (m) => calcularIdadeExataEmData(m.dataNascimento, hoje) < 18,
      );

      return {
        id: i.id,
        protocolo: i.protocolo,
        status: mapStatus(i.status),
        presencaDia: i.presencaDia,
        posicaoFilaEspera,
        atleta: i.user.nomeCompleto,
        email: i.user.email,
        equipe: i.nomeEquipe,
        modalidadeSlug: i.categoria.modalidade.slug,
        modalidadeNome: i.categoria.modalidade.nome,
        categoriaId: i.categoria.id,
        categoriaNome: i.categoria.nome,
        temMenor,
        motivoCancelamento: i.motivoCancelamento,
        criadaEm: i.createdAt.toISOString(),
        documentosOk,
        documentosTotal,
      };
    });
  }

  async cancelarPorAdmin(
    admin: AuthenticatedAdmin,
    inscricaoId: string,
    dto: AdminCancelarInscricaoDto,
  ) {
    const referencia = await this.prisma.inscricao.findUnique({
      where: { id: inscricaoId },
      select: {
        id: true,
        categoriaId: true,
        categoria: { select: { modalidade: { select: { coordenadorId: true } } } },
      },
    });
    if (!referencia) throw new NotFoundException('Inscrição não encontrada.');
    this.garantirCoordenador(admin, referencia.categoria.modalidade.coordenadorId);

    const { resposta, promovidas } = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM categorias WHERE id = ${referencia.categoriaId} FOR UPDATE`;

      const atual = await tx.inscricao.findUnique({
        where: { id: inscricaoId },
        select: { id: true, protocolo: true, status: true, categoriaId: true },
      });
      if (!atual) throw new NotFoundException('Inscrição não encontrada.');
      if (atual.status === InscricaoStatus.CANCELADA) {
        throw new BadRequestException('Esta inscrição já está cancelada.');
      }

      const ocupavaVaga = STATUS_QUE_OCUPAM_VAGA.includes(atual.status);
      const motivo = dto.motivo.trim();
      const cancelada = await tx.inscricao.update({
        where: { id: inscricaoId },
        data: {
          status: InscricaoStatus.CANCELADA,
          motivoCancelamento: motivo,
          canceladaEm: new Date(),
          prazoEm: null,
          filaConfirmarAte: null,
        },
        select: { id: true, protocolo: true, status: true, motivoCancelamento: true },
      });

      await this.estado.registrar(tx, inscricaoId, 'cancelada', `Cancelada pela organização: ${motivo}`);
      const inscricoesPromovidas = ocupavaVaga
        ? await this.filaEspera.preencherVagas(tx, atual.categoriaId)
        : [];

      return {
        resposta: {
          id: cancelada.id,
          protocolo: cancelada.protocolo,
          status: mapStatus(cancelada.status),
          motivoCancelamento: cancelada.motivoCancelamento,
          inscricoesPromovidas,
        },
        promovidas: inscricoesPromovidas,
      };
    });

    if (promovidas.length > 0) {
      await this.filaEspera.avisarPromovidos(promovidas);
    }

    return resposta;
  }

  async atualizarPresenca(
    admin: AuthenticatedAdmin,
    inscricaoId: string,
    dto: AdminAtualizarPresencaDto,
  ) {
    const inscricao = await this.prisma.inscricao.findUnique({
      where: { id: inscricaoId },
      select: {
        id: true,
        status: true,
        categoria: { select: { modalidade: { select: { coordenadorId: true } } } },
      },
    });
    if (!inscricao) throw new NotFoundException('Inscrição não encontrada.');
    this.garantirCoordenador(admin, inscricao.categoria.modalidade.coordenadorId);
    if (inscricao.status === InscricaoStatus.CANCELADA) {
      throw new BadRequestException(
        'Não é possível registrar presença de uma inscrição cancelada.',
      );
    }

    const atualizada = await this.prisma.inscricao.update({
      where: { id: inscricaoId },
      data: { presencaDia: dto.presencaDia },
      select: { id: true, protocolo: true, status: true, presencaDia: true },
    });

    return {
      ...atualizada,
      status: mapStatus(atualizada.status),
    };
  }

  async promoverDaFilaManual(
    admin: AuthenticatedAdmin,
    inscricaoId: string,
  ): Promise<PromocaoFilaManualResposta> {
    const referencia = await this.prisma.inscricao.findUnique({
      where: { id: inscricaoId },
      select: {
        id: true,
        categoriaId: true,
        categoria: { select: { modalidade: { select: { coordenadorId: true } } } },
      },
    });
    if (!referencia) throw new NotFoundException('Inscrição não encontrada.');
    this.garantirCoordenador(admin, referencia.categoria.modalidade.coordenadorId);

    const promovida = await this.prisma.$transaction(async (tx) => {
      // Trava a categoria para impedir overbooking concorrente na convocação manual
      await tx.$queryRaw`SELECT id FROM categorias WHERE id = ${referencia.categoriaId} FOR UPDATE`;

      const atual = await tx.inscricao.findUnique({
        where: { id: inscricaoId },
        select: {
          id: true,
          protocolo: true,
          status: true,
          categoria: { select: { id: true, limiteVagas: true } },
        },
      });
      if (!atual) throw new NotFoundException('Inscrição não encontrada.');
      if (atual.status !== InscricaoStatus.LISTA_ESPERA) {
        throw new BadRequestException(
          'Somente inscrições na lista de espera podem ser convocadas.',
        );
      }

      const ocupadas = await tx.inscricao.count({
        where: {
          categoriaId: atual.categoria.id,
          status: { in: STATUS_QUE_OCUPAM_VAGA },
        },
      });
      if (ocupadas >= atual.categoria.limiteVagas) {
        throw new ConflictException(
          'A categoria está lotada. Cancele uma inscrição ou aumente o limite de vagas antes de chamar da fila.',
        );
      }

      const agora = new Date();
      await tx.inscricao.update({
        where: { id: inscricaoId },
        data: {
          status: InscricaoStatus.AGUARDANDO_EQUIPE,
          filaConfirmarAte: limiteConfirmacaoFila(agora),
          prazoEm: null,
        },
      });
      await this.estado.registrar(
        tx,
        inscricaoId,
        'vaga',
        `Convocada pela organização: confirme em até ${FILA_CONFIRMAR_HORAS} horas`,
      );
      const { novo } = await this.estado.recalcular(tx, inscricaoId, agora);
      return { inscricaoId: atual.id, protocolo: atual.protocolo, novoStatus: novo };
    });

    await this.filaEspera.avisarPromovidos([promovida]);

    return {
      id: promovida.inscricaoId,
      protocolo: promovida.protocolo,
      status: mapStatus(promovida.novoStatus),
      message: `Inscrição ${promovida.protocolo} convocada da lista de espera.`,
    };
  }

  async obterRelatorioEvento(
    admin: AuthenticatedAdmin,
    eventoSlug: string,
    query: AdminRelatorioEventoQueryDto,
  ): Promise<RelatorioEventoAdmin> {
    const evento = await this.prisma.evento.findUnique({
      where: { slug: eventoSlug.trim() },
      select: { id: true, slug: true },
    });
    if (!evento) throw new NotFoundException('Evento não encontrado.');

    const modalidadeFiltro: Prisma.ModalidadeWhereInput = { eventoId: evento.id };
    if (admin.role === AdminRole.GESTOR_MODALIDADE) {
      modalidadeFiltro.coordenadorId = admin.id;
    }
    if (query.modalidadeSlug?.trim()) {
      modalidadeFiltro.slug = query.modalidadeSlug.trim();
    }

    const where: Prisma.InscricaoWhereInput = {
      categoria: { modalidade: modalidadeFiltro },
      status: query.status ?? { not: InscricaoStatus.CANCELADA },
    };

    if (query.periodo === '7' || query.periodo === '30') {
      where.createdAt = {
        gte: new Date(Date.now() - Number(query.periodo) * UM_DIA_MS),
      };
    }

    const inscricoes = await this.prisma.inscricao.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      select: {
        status: true,
        createdAt: true,
        user: { select: { dataNascimento: true, cidade: true, genero: true } },
        integrantes: { select: { dataNascimento: true } },
        categoria: {
          select: {
            genero: true,
            modalidade: { select: { nome: true } },
          },
        },
      },
    });

    const hoje = new Date();
    const porDia = new Map<string, number>();
    const porModalidadeGenero = new Map<
      string,
      { feminino: number; masculino: number }
    >();
    const faixas: Record<string, number> = {
      'Menores (< 18)': 0,
      '18 a 29': 0,
      '30 a 39': 0,
      '40 a 49': 0,
      '50+': 0,
    };
    const cidades = new Map<string, number>();
    const contagemStatus = new Map<StatusInscricao, number>();

    let confirmadas = 0;
    let menores = 0;
    let moradoresSaquarema = 0;

    for (const insc of inscricoes) {
      const st = mapStatus(insc.status);
      contagemStatus.set(st, (contagemStatus.get(st) ?? 0) + 1);
      if (insc.status === InscricaoStatus.CONFIRMADA) confirmadas += 1;

      const dia = `${String(insc.createdAt.getUTCDate()).padStart(2, '0')}/${String(
        insc.createdAt.getUTCMonth() + 1,
      ).padStart(2, '0')}`;
      porDia.set(dia, (porDia.get(dia) ?? 0) + 1);

      const modNome = insc.categoria.modalidade.nome;
      const atualMod = porModalidadeGenero.get(modNome) ?? {
        feminino: 0,
        masculino: 0,
      };
      if (
        insc.user.genero === Genero.FEMININO ||
        (!insc.user.genero && insc.categoria.genero === 'FEMININO')
      ) {
        atualMod.feminino += 1;
      } else if (
        insc.user.genero === Genero.MASCULINO ||
        (!insc.user.genero && insc.categoria.genero === 'MASCULINO')
      ) {
        atualMod.masculino += 1;
      }
      porModalidadeGenero.set(modNome, atualMod);

      const temMenor = insc.integrantes.some(
        (m) => calcularIdadeExataEmData(m.dataNascimento, hoje) < 18,
      );
      const idade = calcularIdadeExataEmData(insc.user.dataNascimento, hoje);
      if (temMenor || idade < 18) {
        menores += 1;
        faixas['Menores (< 18)'] += 1;
      } else if (idade <= 29) {
        faixas['18 a 29'] += 1;
      } else if (idade <= 39) {
        faixas['30 a 39'] += 1;
      } else if (idade <= 49) {
        faixas['40 a 49'] += 1;
      } else {
        faixas['50+'] += 1;
      }

      const cidadeLimpa = insc.user.cidade?.trim() || 'Não informada';
      cidades.set(cidadeLimpa, (cidades.get(cidadeLimpa) ?? 0) + 1);
      if (cidadeLimpa.toLowerCase() === 'saquarema') moradoresSaquarema += 1;
    }

    const inscricoesPorDia = Array.from(porDia.entries()).map(([dia, total]) => ({
      dia,
      total,
    }));

    return {
      eventoSlug: evento.slug,
      totalInscricoes: inscricoes.length,
      confirmadas,
      menores,
      moradoresSaquarema,
      mediaPorDia:
        inscricoesPorDia.length > 0
          ? Math.round(inscricoes.length / inscricoesPorDia.length)
          : 0,
      inscricoesPorDia,
      generoPorModalidade: Array.from(porModalidadeGenero.entries()).map(
        ([modalidade, v]) => ({ modalidade, ...v }),
      ),
      faixasEtarias: Object.entries(faixas).map(([faixa, total]) => ({
        faixa,
        total,
      })),
      cidadesTop: Array.from(cidades.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([cidade, total]) => ({ cidade, total })),
      resumoStatus: Array.from(contagemStatus.entries()).map(([status, total]) => ({
        status,
        total,
      })),
    };
  }

  async exportarCategoriaCsv(admin: AuthenticatedAdmin, categoriaId: string) {
    const categoria = await this.prisma.categoria.findUnique({
      where: { id: categoriaId },
      select: {
        id: true,
        slug: true,
        nome: true,
        modalidade: { select: { nome: true, coordenadorId: true } },
        inscricoes: {
          where: { status: { not: InscricaoStatus.CANCELADA } },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: {
            protocolo: true,
            status: true,
            presencaDia: true,
            nomeEquipe: true,
            createdAt: true,
            user: {
              select: {
                nomeCompleto: true,
                email: true,
                telefone: true,
                cidade: true,
              },
            },
          },
        },
      },
    });

    if (!categoria) throw new NotFoundException('Categoria não encontrada.');
    this.garantirCoordenador(admin, categoria.modalidade.coordenadorId);

    const cabecalho = [
      'Protocolo',
      'Situacao',
      'Presenca',
      'Atleta',
      'Equipe',
      'Email',
      'Telefone',
      'Cidade',
      'Data',
    ];
    const linhas = [
      cabecalho.map(celulaCsv).join(';'),
      ...categoria.inscricoes.map((i) =>
        [
          i.protocolo,
          i.status,
          i.presencaDia,
          i.user.nomeCompleto,
          i.nomeEquipe ?? '',
          i.user.email,
          i.user.telefone ?? '',
          i.user.cidade ?? '',
          i.createdAt.toISOString().slice(0, 10),
        ]
          .map(celulaCsv)
          .join(';'),
      ),
    ];

    const nomeArquivo = `inscritos-${categoria.slug.replace(/[^a-z0-9-]/gi, '_')}.csv`;
    return {
      buffer: Buffer.from(`\uFEFF${linhas.join('\r\n')}`, 'utf8'),
      contentType: 'text/csv; charset=utf-8',
      nomeArquivo,
    };
  }

  private garantirCoordenador(
    admin: AuthenticatedAdmin,
    coordenadorId: string | null,
  ): void {
    if (
      admin.role === AdminRole.GESTOR_MODALIDADE &&
      coordenadorId !== admin.id
    ) {
      throw new ForbiddenException(
        'Você não tem permissão para gerenciar inscrições desta modalidade.',
      );
    }
  }
}
