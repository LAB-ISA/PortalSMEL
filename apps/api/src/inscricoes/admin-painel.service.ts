import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CategoriaQuaseLotada,
  DashboardEventoResumo,
  DocumentoIntegrantePainel,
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
  Prisma,
  PresencaStatus,
} from '@prisma/client';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import {
  STATUS_ATIVOS,
  STATUS_QUE_OCUPAM_VAGA,
} from '../common/constants/inscricao-vagas.constants';
import { calcularIdadeExataEmData } from '../common/utils/idade.util';
import { ESCOPO_PERFIL } from '../documentos-pessoa/documentos-pessoa.service';
import { MailService } from '../mail/mail.service';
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
  prova,
} from './inscricao-estado.service';
import {
  documentosExigidos,
  FILA_CONFIRMAR_HORAS,
  limiteConfirmacaoFila,
} from './inscricao-regras';
import { InscricoesService } from './inscricoes.service';
import { mascararCpf } from '../common/utils/cpf.util';

/** A lista do painel (gestor incluso) só leva os 6 dígitos do meio do CPF: bastam para a busca do check-in. */
const cpfDoPainel = (cpf: string | null | undefined) => (cpf ? mascararCpf(cpf) : null);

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

/** Categoria com vaga, mas quase sem: restam no máximo 2 vagas ou 10% delas (o que for maior). */
export function quaseLotada(vagas: number, ocupadas: number): boolean {
  const restam = vagas - ocupadas;
  return restam > 0 && restam <= Math.max(2, Math.ceil(vagas * 0.1));
}

/** Inscrições que entram nas planilhas (todas menos as canceladas), com o que as colunas pedem. */
const SELECT_INSCRICOES_CSV = {
  where: { status: { not: InscricaoStatus.CANCELADA } },
  orderBy: [{ createdAt: 'asc' as const }, { id: 'asc' as const }],
  select: {
    protocolo: true,
    status: true,
    presencaDia: true,
    nomeEquipe: true,
    createdAt: true,
    user: { select: { nomeCompleto: true, email: true, telefone: true, cidade: true } },
    integrantes: {
      orderBy: { ordem: 'asc' as const },
      select: { nomeCompleto: true, cpf: true, dataNascimento: true, camiseta: true, situacao: true },
    },
  },
} satisfies Prisma.Categoria$inscricoesArgs;

type InscricaoCsv = Prisma.InscricaoGetPayload<{ select: typeof SELECT_INSCRICOES_CSV.select }>;

const CABECALHO_CSV = [
  'Protocolo',
  'SituacaoInscricao',
  'Presenca',
  'Equipe',
  'Atleta',
  'CPF',
  'Nascimento',
  'Camiseta',
  'SituacaoAtleta',
  'Responsavel',
  'EmailResponsavel',
  'Telefone',
  'Cidade',
  'DataInscricao',
];

/** Uma linha por atleta da inscrição (ou uma só, com o responsável, quando ainda não há integrantes). */
function linhasCsvDaInscricao(i: InscricaoCsv): string[][] {
  const dataInsc = i.createdAt.toISOString().slice(0, 10);
  const responsavel = [i.user.nomeCompleto, i.user.email, i.user.telefone ?? '', i.user.cidade ?? '', dataInsc];
  const inicio = [i.protocolo, i.status, i.presencaDia, i.nomeEquipe ?? ''];
  if (i.integrantes.length === 0) {
    return [[...inicio, i.user.nomeCompleto, '', '', '', 'RESPONSAVEL', ...responsavel]];
  }
  return i.integrantes.map((a) => [
    ...inicio,
    a.nomeCompleto,
    a.cpf,
    a.dataNascimento.toISOString().slice(0, 10),
    a.camiseta ?? '',
    a.situacao,
    ...responsavel,
  ]);
}

function arquivoCsv(linhas: string[], nomeArquivo: string) {
  return {
    buffer: Buffer.from(`\uFEFF${linhas.join('\r\n')}`, 'utf8'),
    contentType: 'text/csv; charset=utf-8',
    nomeArquivo,
  };
}

function acumularFaixaEtaria(faixas: Record<string, number>, idade: number): void {
  if (idade < 18) faixas['Menores (< 18)'] += 1;
  else if (idade <= 29) faixas['18 a 29'] += 1;
  else if (idade <= 39) faixas['30 a 39'] += 1;
  else if (idade <= 49) faixas['40 a 49'] += 1;
  else faixas['50+'] += 1;
}

@Injectable()
export class AdminPainelService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly estado: InscricaoEstadoService,
    private readonly inscricoes: InscricoesService,
    private readonly filaEspera: FilaEsperaService,
    private readonly mail: MailService,
  ) {}

  async obterPendenciasPorEvento(
    admin: AuthenticatedAdmin,
  ): Promise<ResumoPendenciasEvento[]> {
    const filtroModalidade: Prisma.ModalidadeWhereInput =
      admin.role === AdminRole.GESTOR_MODALIDADE
        ? { coordenadorId: admin.id }
        : {};

    const eventos = await this.prisma.evento.findMany({
      orderBy: [{ destaque: 'desc' }, { dataInicio: 'desc' }],
      select: {
        slug: true,
        modalidades: {
          where: filtroModalidade,
          select: {
            nome: true,
            slug: true,
            categorias: {
              select: {
                id: true,
                nome: true,
                limiteVagas: true,
                inscricoes: {
                  where: { status: { in: STATUS_ATIVOS } },
                  select: {
                    id: true,
                    status: true,
                    prazoEm: true,
                    filaConfirmarAte: true,
                    integrantes: {
                      select: { userId: true, dependenteId: true, cpf: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const limite24h = new Date(Date.now() + UM_DIA_MS);
    const dadosPorEvento = eventos.map((evento) => {
      let listaEspera = 0;
      let inscricoesTotal = 0;
      let filaVencendo = 0;
      let prazosVencendo = 0;
      const categoriasQuaseLotadas: CategoriaQuaseLotada[] = [];
      const inscricaoIds = new Set<string>();
      const chavesDonos = new Set<string>();

      for (const mod of evento.modalidades) {
        for (const cat of mod.categorias) {
          let ocupadas = 0;
          for (const insc of cat.inscricoes) {
            inscricoesTotal += 1;
            inscricaoIds.add(insc.id);
            if (insc.status === InscricaoStatus.LISTA_ESPERA) {
              listaEspera += 1;
            } else {
              ocupadas += 1;
            }
            if (insc.filaConfirmarAte && insc.filaConfirmarAte <= limite24h) {
              filaVencendo += 1;
            } else if (insc.prazoEm && insc.prazoEm <= limite24h) {
              prazosVencendo += 1;
            }
            for (const integ of insc.integrantes) {
              chavesDonos.add(donoChaveDoIntegrante(integ));
            }
          }
          if (typeof cat.limiteVagas === 'number' && quaseLotada(cat.limiteVagas, ocupadas)) {
            categoriasQuaseLotadas.push({
              categoriaId: cat.id,
              modalidade: mod.nome,
              modalidadeSlug: mod.slug,
              categoria: cat.nome,
              vagas: cat.limiteVagas,
              ocupadas,
            });
          }
        }
      }

      return {
        eventoSlug: evento.slug,
        listaEspera,
        inscricoesTotal,
        filaVencendo,
        prazosVencendo,
        categoriasQuaseLotadas,
        inscricaoIds,
        chavesDonos,
      };
    });

    const todasInscricaoIds = new Set<string>();
    const todasChavesDonos = new Set<string>();
    for (const d of dadosPorEvento) {
      for (const id of d.inscricaoIds) todasInscricaoIds.add(id);
      for (const chave of d.chavesDonos) todasChavesDonos.add(chave);
    }

    const docsPendentes =
      todasInscricaoIds.size > 0 || todasChavesDonos.size > 0
        ? await this.prisma.documentoPessoa.findMany({
            where: {
              status: DocumentoPessoaStatus.EM_ANALISE,
              OR: [
                ...(todasInscricaoIds.size > 0
                  ? [{ escopo: { in: [...todasInscricaoIds] } }]
                  : []),
                ...(todasChavesDonos.size > 0
                  ? [
                      {
                        escopo: ESCOPO_PERFIL,
                        donoChave: { in: [...todasChavesDonos] },
                      },
                    ]
                  : []),
              ],
            },
            select: { donoChave: true, escopo: true },
          })
        : [];

    return dadosPorEvento.map((d) => {
      let documentosPendentes = 0;
      for (const doc of docsPendentes) {
        const pertencePorEscopo =
          doc.escopo !== ESCOPO_PERFIL && d.inscricaoIds.has(doc.escopo);
        const pertencePorPerfil =
          doc.escopo === ESCOPO_PERFIL && d.chavesDonos.has(doc.donoChave);
        if (pertencePorEscopo || pertencePorPerfil) {
          documentosPendentes += 1;
        }
      }

      return {
        eventoSlug: d.eventoSlug,
        documentosPendentes,
        listaEspera: d.listaEspera,
        inscricoesTotal: d.inscricoesTotal,
        filaVencendo: d.filaVencendo,
        prazosVencendo: d.prazosVencendo,
        categoriasQuaseLotadas: d.categoriasQuaseLotadas,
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
        representanteNaEquipe: true,
        emergenciaNome: true,
        emergenciaTelefone: true,
        motivoCancelamento: true,
        prazoEm: true,
        filaConfirmarAte: true,
        createdAt: true,
        user: {
          select: {
            nomeCompleto: true,
            email: true,
            telefone: true,
            cidade: true,
          },
        },
        integrantes: {
          orderBy: { ordem: 'asc' },
          select: {
            id: true,
            nomeCompleto: true,
            situacao: true,
            ehResponsavel: true,
            userId: true,
            dependenteId: true,
            cpf: true,
            dataNascimento: true,
            camiseta: true,
            responsavelNome: true,
            responsavelCpf: true,
            responsavelParentesco: true,
            responsavelEmail: true,
            autorizadoEm: true,
            user: { select: { email: true, telefone: true, cidade: true } },
            dependente: {
              select: {
                responsavel: {
                  select: { nomeCompleto: true, cpf: true, email: true },
                },
              },
            },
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
                documentos: {
                  orderBy: { ordem: 'asc' },
                  select: {
                    tipo: {
                      select: {
                        id: true,
                        slug: true,
                        nome: true,
                        reaproveitavel: true,
                        ativo: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const hoje = new Date();
    const chavesDonos = new Set<string>();
    const inscricaoIds = inscricoes.map((i) => i.id);
    for (const i of inscricoes) {
      for (const integ of i.integrantes) {
        chavesDonos.add(donoChaveDoIntegrante(integ));
      }
    }

    const docs = chavesDonos.size
      ? await this.prisma.documentoPessoa.findMany({
          where: {
            donoChave: { in: [...chavesDonos] },
            escopo: { in: [ESCOPO_PERFIL, ...inscricaoIds] },
          },
          select: {
            id: true,
            donoChave: true,
            tipoId: true,
            escopo: true,
            status: true,
            motivoRecusa: true,
            mimeType: true,
            nomeArquivo: true,
            updatedAt: true,
          },
        })
      : [];

    const docsPorChave = new Map<string, typeof docs>();
    const docsPorId = new Map<string, (typeof docs)[number]>();
    for (const d of docs) {
      const lista = docsPorChave.get(d.donoChave) ?? [];
      lista.push(d);
      docsPorChave.set(d.donoChave, lista);
      docsPorId.set(d.id, d);
    }

    const posPorCategoria = new Map<string, number>();

    return inscricoes.map((i) => {
      let posicaoFilaEspera: number | null = null;
      if (i.status === InscricaoStatus.LISTA_ESPERA) {
        const atual = (posPorCategoria.get(i.categoria.id) ?? 0) + 1;
        posPorCategoria.set(i.categoria.id, atual);
        posicaoFilaEspera = atual;
      }

      const tiposAtivos = i.categoria.modalidade.documentos
        .filter((d) => d.tipo.ativo)
        .map((d) => ({
          id: d.tipo.id,
          slug: d.tipo.slug,
          nome: d.tipo.nome,
          reaproveitavel: d.tipo.reaproveitavel,
        }));

      let documentosTotal = 0;
      let documentosOk = 0;
      let documentosEmAnalise = 0;
      const integrantes = i.integrantes.map((m) => {
        const exigidos = documentosExigidos(
          tiposAtivos,
          docsPorChave.get(donoChaveDoIntegrante(m)) ?? [],
          i.id,
        );
        const documentosIntegrante: DocumentoIntegrantePainel[] = exigidos.map((ex) => {
          const bruto = ex.documentoId ? docsPorId.get(ex.documentoId) : undefined;
          return {
            ...ex,
            ...(bruto
              ? {
                  nomeArquivo: bruto.nomeArquivo,
                  mimeType: bruto.mimeType,
                  enviadoEm: bruto.updatedAt.toISOString(),
                }
              : {}),
          };
        });
        documentosTotal += documentosIntegrante.length;
        documentosOk += documentosIntegrante.filter((d) => d.status === 'aprovado').length;
        documentosEmAnalise += documentosIntegrante.filter((d) => d.status === 'em_analise').length;

        const respDep = m.dependente?.responsavel;
        return {
          id: m.id,
          nome: m.nomeCompleto,
          situacao: m.situacao,
          ehResponsavel: m.ehResponsavel,
          menor: !m.userId && !m.dependenteId,
          dependente: Boolean(m.dependenteId),
          cpf: cpfDoPainel(m.cpf),
          dataNascimento: m.dataNascimento.toISOString().slice(0, 10),
          camiseta: m.camiseta ?? null,
          email: m.user?.email ?? null,
          telefone: m.user?.telefone ?? null,
          cidade: m.user?.cidade ?? null,
          responsavelNome: m.responsavelNome ?? respDep?.nomeCompleto ?? null,
          responsavelCpf: cpfDoPainel(m.responsavelCpf ?? respDep?.cpf),
          responsavelParentesco: m.responsavelParentesco ?? (respDep ? 'Responsável legal (conta)' : null),
          responsavelEmail: m.responsavelEmail ?? respDep?.email ?? null,
          autorizadoEm: m.autorizadoEm ? m.autorizadoEm.toISOString() : null,
          documentos: documentosIntegrante,
        };
      });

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
        telefone: i.user.telefone ?? null,
        cidade: i.user.cidade ?? null,
        emergenciaNome: i.emergenciaNome ?? null,
        emergenciaTelefone: i.emergenciaTelefone ?? null,
        equipe: i.nomeEquipe,
        representanteNaEquipe: i.representanteNaEquipe,
        modalidadeSlug: i.categoria.modalidade.slug,
        modalidadeNome: i.categoria.modalidade.nome,
        categoriaId: i.categoria.id,
        categoriaNome: i.categoria.nome,
        temMenor,
        motivoCancelamento: i.motivoCancelamento,
        criadaEm: i.createdAt.toISOString(),
        prazoEm: i.prazoEm ? i.prazoEm.toISOString() : null,
        filaConfirmarAte: i.filaConfirmarAte
          ? i.filaConfirmarAte.toISOString()
          : null,
        documentosOk,
        documentosEmAnalise,
        documentosTotal,
        integrantes,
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

    const motivo = dto.motivo.trim();
    const agora = new Date();
    const { resposta, promovidas, aviso } = await this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM categorias WHERE id = ${referencia.categoriaId} FOR UPDATE`;

        const atual = await this.estado.carregar(tx, inscricaoId);
        if (atual.status === InscricaoStatus.CANCELADA) {
          throw new BadRequestException('Esta inscrição já está cancelada.');
        }

        const ocupavaVaga = STATUS_QUE_OCUPAM_VAGA.includes(atual.status);
        await this.inscricoes.encerrar(
          tx,
          inscricaoId,
          `Cancelada pela organização: ${motivo}`,
          agora,
        );
        const inscricoesPromovidas = ocupavaVaga
          ? await this.filaEspera.preencherVagas(tx, atual.categoriaId, agora)
          : [];

        return {
          resposta: {
            id: atual.id,
            protocolo: atual.protocolo,
            status: 'cancelada' as StatusInscricao,
            motivoCancelamento: `Cancelada pela organização: ${motivo}`.slice(
              0,
              300,
            ),
            inscricoesPromovidas,
          },
          promovidas: inscricoesPromovidas,
          aviso: {
            para: atual.user.email,
            nome: atual.user.nomeCompleto,
            assunto: 'Inscrição cancelada pela organização',
            paragrafos: [
              `A inscrição ${atual.protocolo} em ${prova(atual.categoria)} foi cancelada pela organização.`,
              `Motivo informado: ${motivo}.`,
            ],
            caminho: `/minha-conta/inscricoes/${atual.id}`,
            rotuloLink: 'Ver a inscrição',
          },
        };
      },
    );

    await this.mail.avisar(aviso);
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
    // Presença (ou falta) só faz sentido para quem tem a vaga confirmada; voltar para pendente vale sempre.
    if (
      dto.presencaDia !== PresencaStatus.PENDENTE &&
      inscricao.status !== InscricaoStatus.CONFIRMADA
    ) {
      throw new BadRequestException(
        'Só é possível registrar presença de inscrições confirmadas.',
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
        integrantes: {
          select: {
            dataNascimento: true,
            user: { select: { genero: true } },
            dependente: { select: { genero: true } },
          },
        },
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

      const atletas = insc.integrantes;
      if (atletas.length > 0) {
        let inscricaoTemMenor = false;
        for (const atleta of atletas) {
          const idade = calcularIdadeExataEmData(atleta.dataNascimento, hoje);
          if (idade < 18) inscricaoTemMenor = true;
          acumularFaixaEtaria(faixas, idade);

          const generoAtleta = atleta.user?.genero ?? atleta.dependente?.genero ?? null;
          if (
            generoAtleta === Genero.FEMININO ||
            (!generoAtleta && insc.categoria.genero === 'FEMININO')
          ) {
            atualMod.feminino += 1;
          } else if (
            generoAtleta === Genero.MASCULINO ||
            (!generoAtleta && insc.categoria.genero === 'MASCULINO')
          ) {
            atualMod.masculino += 1;
          }
        }
        if (inscricaoTemMenor) menores += 1;
      } else {
        const idadeResp = calcularIdadeExataEmData(insc.user.dataNascimento, hoje);
        if (idadeResp < 18) menores += 1;
        acumularFaixaEtaria(faixas, idadeResp);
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
      }
      porModalidadeGenero.set(modNome, atualMod);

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
        inscricoes: SELECT_INSCRICOES_CSV,
      },
    });

    if (!categoria) throw new NotFoundException('Categoria não encontrada.');
    this.garantirCoordenador(admin, categoria.modalidade.coordenadorId);

    const linhas = [CABECALHO_CSV.map(celulaCsv).join(';')];
    for (const i of categoria.inscricoes) {
      for (const linha of linhasCsvDaInscricao(i)) linhas.push(linha.map(celulaCsv).join(';'));
    }

    const nomeArquivo = `inscritos-${categoria.slug.replace(/[^a-z0-9-]/gi, '_')}.csv`;
    return arquivoCsv(linhas, nomeArquivo);
  }

  /** Planilha única do evento: todas as categorias (as do gestor, se for gestor), com Modalidade e Categoria na frente. */
  async exportarEventoCsv(admin: AuthenticatedAdmin, eventoSlug: string) {
    const evento = await this.prisma.evento.findUnique({
      where: { slug: eventoSlug },
      select: {
        slug: true,
        modalidades: {
          where: admin.role === AdminRole.GESTOR_MODALIDADE ? { coordenadorId: admin.id } : {},
          orderBy: { nome: 'asc' },
          select: {
            nome: true,
            categorias: {
              orderBy: { nome: 'asc' },
              select: { nome: true, inscricoes: SELECT_INSCRICOES_CSV },
            },
          },
        },
      },
    });
    if (!evento) throw new NotFoundException('Evento não encontrado.');

    const linhas = [['Modalidade', 'Categoria', ...CABECALHO_CSV].map(celulaCsv).join(';')];
    for (const m of evento.modalidades) {
      for (const c of m.categorias) {
        for (const i of c.inscricoes) {
          for (const linha of linhasCsvDaInscricao(i)) linhas.push([m.nome, c.nome, ...linha].map(celulaCsv).join(';'));
        }
      }
    }
    return arquivoCsv(linhas, `inscritos-${evento.slug.replace(/[^a-z0-9-]/gi, '_')}.csv`);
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
