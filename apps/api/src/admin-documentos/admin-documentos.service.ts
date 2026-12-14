import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  DocumentoAnaliseAdmin,
  EscopoDocumentoAnalise,
} from '@festival-de-verao/shared-types';
import {
  AdminRole,
  DocumentoPessoaStatus,
  InscricaoStatus,
  MatriculaStatus,
  Prisma,
} from '@prisma/client';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { STATUS_ATIVOS } from '../common/constants/inscricao-vagas.constants';
import { StorageService } from '../common/storage/storage.service';
import {
  ArquivoAberto,
  ESCOPO_PERFIL,
} from '../documentos-pessoa/documentos-pessoa.service';
import {
  donoChaveDoIntegrante,
  InscricaoEstadoService,
  prova,
} from '../inscricoes/inscricao-estado.service';
import {
  FilaEsperaService,
  type InscricaoPromovidaResumo,
} from '../inscricoes/fila-espera.service';
import { PRAZO_DIAS } from '../inscricoes/inscricao-regras';
import {
  filtroIntegranteDoDono,
  InscricoesService,
} from '../inscricoes/inscricoes.service';
import { PrazosService } from '../inscricoes/prazos.service';
import { MailService } from '../mail/mail.service';
import { STATUS_MATRICULA_ATIVOS } from '../matriculas/matricula-regras';
import {
  donoChaveDaMatricula,
  filtroMatriculaDoDono,
  MatriculasService,
} from '../matriculas/matriculas.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdminListarDocumentosQueryDto,
  AvaliarDocumentoPessoaDto,
} from './dtos/admin-documentos.dto';

/** Data e hora de Brasília para os e-mails (ex.: 12/01/2027, 14:30). */
function dataHoraBr(d: Date): string {
  return d.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const DOC_ADMIN_SELECT = {
  id: true,
  donoChave: true,
  cpfAvulso: true,
  escopo: true,
  tipoId: true,
  status: true,
  motivoRecusa: true,
  mimeType: true,
  nomeArquivo: true,
  updatedAt: true,
  tipo: { select: { nome: true, slug: true } },
  usuario: { select: { nomeCompleto: true } },
  dependente: {
    select: {
      nomeCompleto: true,
      responsavel: { select: { nomeCompleto: true } },
    },
  },
} as const;

type DocAdminLinha = Prisma.DocumentoPessoaGetPayload<{
  select: typeof DOC_ADMIN_SELECT;
}>;

interface ContextoEnriquecimento {
  nomesMenoresPorCpf: Map<string, string>;
  vinculosPorChave: Map<string, Set<string>>;
  vinculoPorEscopo: Map<string, { tipo: 'INSCRICAO' | 'MATRICULA'; rotulo: string }>;
}

/**
 * Mesa avaliadora administrativa de DocumentoPessoa. Fica em módulo próprio para orquestrar
 * Inscrições (PrazosService/InscricoesService) e Matrículas (MatriculasService) sem ciclo de módulos.
 */
@Injectable()
export class AdminDocumentosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly inscricoes: InscricoesService,
    private readonly prazos: PrazosService,
    private readonly matriculas: MatriculasService,
    private readonly mail: MailService,
    private readonly filaEspera: FilaEsperaService,
    private readonly estado: InscricaoEstadoService,
  ) {}

  async listar(
    admin: AuthenticatedAdmin,
    query: AdminListarDocumentosQueryDto = {},
  ): Promise<DocumentoAnaliseAdmin[]> {
    const eventoSlug = query.eventoSlug?.trim() || undefined;
    // A modalidade só vale junto com o evento: o mesmo slug (ex.: "surf") existe em vários eventos.
    const modalidadeSlug = eventoSlug ? query.modalidadeSlug?.trim() || undefined : undefined;
    const ehGestor = admin.role === AdminRole.GESTOR_MODALIDADE;

    let where: Prisma.DocumentoPessoaWhereInput = {};
    const modalidadeFiltro: Prisma.ModalidadeWhereInput = {};
    if (ehGestor) modalidadeFiltro.coordenadorId = admin.id;
    if (eventoSlug) modalidadeFiltro.evento = { slug: eventoSlug };
    if (modalidadeSlug) modalidadeFiltro.slug = modalidadeSlug;
    if (ehGestor || eventoSlug) {

      const inscricoesEscopo = await this.prisma.inscricao.findMany({
        where: {
          status: { in: STATUS_ATIVOS },
          categoria: { modalidade: modalidadeFiltro },
        },
        select: {
          id: true,
          integrantes: {
            select: { userId: true, dependenteId: true, cpf: true },
          },
        },
      });

      if (inscricoesEscopo.length === 0) return [];

      const inscricaoIds = inscricoesEscopo.map((i) => i.id);
      const chavesDonos = new Set<string>();
      for (const insc of inscricoesEscopo) {
        for (const integ of insc.integrantes) {
          chavesDonos.add(donoChaveDoIntegrante(integ));
        }
      }

      where = {
        OR: [
          { escopo: { in: inscricaoIds } },
          ...(chavesDonos.size > 0
            ? [{ escopo: ESCOPO_PERFIL, donoChave: { in: [...chavesDonos] } }]
            : []),
        ],
      };
    }

    const docs = await this.prisma.documentoPessoa.findMany({
      where,
      orderBy: [{ status: 'asc' }, { updatedAt: 'asc' }],
      select: DOC_ADMIN_SELECT,
    });

    if (docs.length === 0) return [];

    const contexto = await this.carregarContexto(
      docs,
      eventoSlug ? modalidadeFiltro : undefined,
    );
    return docs.map((d) => this.serializar(d, contexto));
  }

  async obterArquivo(
    admin: AuthenticatedAdmin,
    id: string,
  ): Promise<ArquivoAberto> {
    const doc = await this.prisma.documentoPessoa.findUnique({
      where: { id },
      select: {
        id: true,
        donoChave: true,
        escopo: true,
        caminhoArquivo: true,
        mimeType: true,
        nomeArquivo: true,
      },
    });
    if (!doc) throw new NotFoundException('Documento não encontrado.');
    await this.garantirPermissaoGestor(admin, doc, false);
    return {
      stream: this.storage.abrirStreamLeitura(doc.caminhoArquivo),
      mimeType: doc.mimeType,
      nomeArquivo: doc.nomeArquivo,
    };
  }

  async avaliar(
    admin: AuthenticatedAdmin,
    id: string,
    dto: AvaliarDocumentoPessoaDto,
  ): Promise<DocumentoAnaliseAdmin> {
    let motivoRecusaFinal: string | null = null;
    if (dto.status === DocumentoPessoaStatus.RECUSADO) {
      const limpo = (dto.motivoRecusa || '').trim();
      if (limpo.length < 5) {
        throw new BadRequestException(
          'Informe o motivo da recusa com pelo menos 5 caracteres.',
        );
      }
      motivoRecusaFinal = limpo;
    }

    const existente = await this.prisma.documentoPessoa.findUnique({
      where: { id },
      select: { id: true, donoChave: true, escopo: true },
    });
    if (!existente) throw new NotFoundException('Documento não encontrado.');
    await this.garantirPermissaoGestor(admin, existente);

    const agora = new Date();
    const recusa = dto.status === DocumentoPessoaStatus.RECUSADO;
    const inscricaoEscopo = existente.escopo === ESCOPO_PERFIL ? null : existente.escopo;
    const filtroMat = filtroMatriculaDoDono(existente.donoChave);

    // Antes: o que pode mudar com a avaliação, para avisar só quem mudou de fato.
    const [inscAntes, matsAntes] = await Promise.all([
      recusa
        ? this.prazos.inscricoesAntesDaRecusa(existente.donoChave)
        : this.prisma.inscricao
            .findMany({
              where: {
                status: { in: STATUS_ATIVOS.filter((s) => s !== InscricaoStatus.CONFIRMADA) },
                OR: [
                  { integrantes: { some: filtroIntegranteDoDono(existente.donoChave) } },
                  ...(inscricaoEscopo ? [{ id: inscricaoEscopo }] : []),
                ],
              },
              select: { id: true },
            })
            .then((l) => l.map((i) => i.id)),
      filtroMat
        ? this.prisma.matricula
            .findMany({
              where: {
                ...filtroMat,
                status: {
                  in: recusa
                    ? STATUS_MATRICULA_ATIVOS
                    : STATUS_MATRICULA_ATIVOS.filter((s) => s !== MatriculaStatus.CONFIRMADA),
                },
              },
              select: { id: true },
            })
            .then((l) => l.map((m) => m.id))
        : Promise.resolve([] as string[]),
    ]);

    // Avaliação e recálculo das inscrições e matrículas juntos: ou tudo fica salvo, ou nada.
    const { doc: atualizado, promovidas } = await this.prisma.$transaction(
      async (tx) => {
        const doc = await tx.documentoPessoa.update({
          where: { id },
          data: {
            status: dto.status,
            motivoRecusa: motivoRecusaFinal,
            avaliadoPorId: admin.id,
            avaliadoEm: agora,
          },
          select: DOC_ADMIN_SELECT,
        });
        await this.inscricoes.recalcularDoDono(tx, existente.donoChave, inscricaoEscopo, agora);
        await this.matriculas.recalcularDoDono(tx, existente.donoChave, agora);

        const promovidasNaAvaliacao: InscricaoPromovidaResumo[] = [];
        if (doc.tipo?.slug === 'comprovante-residencia') {
          const naFila = await tx.inscricao.findMany({
            where: {
              status: InscricaoStatus.LISTA_ESPERA,
              OR: [
                { integrantes: { some: filtroIntegranteDoDono(existente.donoChave) } },
                ...(inscricaoEscopo ? [{ id: inscricaoEscopo }] : []),
              ],
            },
            select: { categoriaId: true },
          });
          const categorias = [...new Set(naFila.map((i) => i.categoriaId))].sort();
          for (const categoriaId of categorias) {
            await this.estado.travarCategoria(tx, categoriaId);
            const subidas = await this.filaEspera.preencherVagas(tx, categoriaId, agora);
            promovidasNaAvaliacao.push(...subidas);
          }
        }

        return { doc, promovidas: promovidasNaAvaliacao };
      },
      { timeout: 60_000, maxWait: 10_000 },
    );

    // Depois de salvo: os e-mails.
    if (recusa) {
      await this.prazos.avisarRecusa(atualizado, inscAntes);
      await this.avisarMatriculasRecusadas(atualizado, matsAntes);
    } else {
      await this.avisarConfirmadas(inscAntes, matsAntes);
    }
    if (promovidas.length > 0) {
      await this.filaEspera.avisarPromovidos(promovidas);
    }

    const contexto = await this.carregarContexto([atualizado]);
    return this.serializar(atualizado, contexto);
  }

  /** Matrículas que voltaram a pedir documento com a recusa. */
  private async avisarMatriculasRecusadas(doc: DocAdminLinha, matriculaIds: string[]): Promise<void> {
    if (matriculaIds.length === 0) return;
    const matsAfetadas = await this.prisma.matricula.findMany({
      where: {
        id: { in: matriculaIds },
        status: MatriculaStatus.PENDENTE_DOCUMENTOS,
      },
      include: {
        user: { select: { email: true, nomeCompleto: true } },
        turma: { include: { projeto: true } },
      },
    });

    for (const m of matsAfetadas) {
      // Documento só desta matrícula não diz respeito às outras. Já pendente também é avisado: é outro documento.
      if (doc.escopo !== ESCOPO_PERFIL && doc.escopo !== m.id) continue;
      await this.mail.avisar({
        para: m.user.email,
        nome: m.user.nomeCompleto,
        assunto: 'Um documento da matrícula precisa ser enviado de novo',
        paragrafos: [
          `O documento "${doc.tipo.nome}" da matrícula ${m.protocolo} (${m.turma.projeto.nome} · ${m.turma.nome}) foi recusado${doc.motivoRecusa ? `: ${doc.motivoRecusa}` : ''}.`,
          `Envie de novo em até ${PRAZO_DIAS} dias.`,
        ],
        caminho: `/minha-conta/matriculas/${m.id}`,
        rotuloLink: 'Enviar o documento',
      });
    }
  }

  /** Inscrições e matrículas que ficaram confirmadas com a aprovação. */
  private async avisarConfirmadas(inscricaoIds: string[], matriculaIds: string[]): Promise<void> {
    if (inscricaoIds.length > 0) {
      const confirmadas = await this.prisma.inscricao.findMany({
        where: {
          id: { in: inscricaoIds },
          status: InscricaoStatus.CONFIRMADA,
        },
        include: {
          user: { select: { email: true, nomeCompleto: true } },
          categoria: {
            include: {
              modalidade: {
                include: {
                  evento: true,
                  documentos: { include: { tipo: true }, orderBy: { ordem: 'asc' } },
                },
              },
            },
          },
        },
      });
      for (const i of confirmadas) {
        await this.mail.avisar({
          para: i.user.email,
          nome: i.user.nomeCompleto,
          assunto: 'Inscrição confirmada',
          paragrafos: [
            `Todos os documentos da inscrição ${i.protocolo} em ${prova(i.categoria)} foram aprovados e sua participação está confirmada.`,
            ...(i.filaConfirmarAte
              ? [`A vaga veio da lista de espera: confirme no site até ${dataHoraBr(i.filaConfirmarAte)}, ou ela passa para a próxima pessoa.`]
              : []),
          ],
          caminho: `/minha-conta/inscricoes/${i.id}`,
          rotuloLink: 'Ver inscrição',
        });
      }
    }

    if (matriculaIds.length > 0) {
      const confirmadas = await this.prisma.matricula.findMany({
        where: {
          id: { in: matriculaIds },
          status: MatriculaStatus.CONFIRMADA,
        },
        include: {
          user: { select: { email: true, nomeCompleto: true } },
          turma: { include: { projeto: true } },
        },
      });
      for (const m of confirmadas) {
        await this.mail.avisar({
          para: m.user.email,
          nome: m.user.nomeCompleto,
          assunto: 'Matrícula confirmada',
          paragrafos: [
            `Todos os documentos da matrícula ${m.protocolo} de ${m.alunoNome} em ${m.turma.projeto.nome} · ${m.turma.nome} foram aprovados e a vaga está confirmada.`,
            ...(m.filaConfirmarAte
              ? [`A vaga veio da lista de espera: confirme no site até ${dataHoraBr(m.filaConfirmarAte)}, ou ela passa para a próxima pessoa.`]
              : []),
          ],
          caminho: `/minha-conta/matriculas/${m.id}`,
          rotuloLink: 'Ver matrícula',
        });
      }
    }
  }

  private async garantirPermissaoGestor(
    admin: AuthenticatedAdmin,
    doc: { donoChave: string; escopo: string },
    apenasAtivos = true,
  ): Promise<void> {
    if (admin.role !== AdminRole.GESTOR_MODALIDADE) return;

    const vinculo = await this.prisma.inscricao.findFirst({
      where: {
        ...(apenasAtivos ? { status: { in: STATUS_ATIVOS } } : {}),
        categoria: { modalidade: { coordenadorId: admin.id } },
        // Documento de uma inscrição só vale por ela; o do perfil, por qualquer inscrição do dono.
        ...(doc.escopo !== ESCOPO_PERFIL ? { id: doc.escopo } : {}),
        integrantes: { some: filtroIntegranteDoDono(doc.donoChave) },
      },
      select: { id: true },
    });

    if (!vinculo) {
      throw new ForbiddenException(
        'Você não tem permissão para acessar documentos fora das suas modalidades.',
      );
    }
  }

  /** `filtroModalidade`: com evento (e talvez modalidade) escolhido, só mostra os vínculos daquele recorte. */
  private async carregarContexto(
    docs: DocAdminLinha[],
    filtroModalidade?: Prisma.ModalidadeWhereInput,
  ): Promise<ContextoEnriquecimento> {
    const cpfsMenores = [
      ...new Set(
        docs
          .map((d) => d.cpfAvulso)
          .filter((cpf): cpf is string => Boolean(cpf)),
      ),
    ];
    const escoposEspecificos = [
      ...new Set(
        docs.map((d) => d.escopo).filter((e) => e !== ESCOPO_PERFIL),
      ),
    ];

    const userIds = new Set<string>();
    const depIds = new Set<string>();
    const cpfs = new Set<string>(cpfsMenores);
    for (const d of docs) {
      if (d.donoChave.startsWith('U:')) userIds.add(d.donoChave.slice(2));
      else if (d.donoChave.startsWith('D:')) depIds.add(d.donoChave.slice(2));
      else if (d.donoChave.startsWith('C:')) cpfs.add(d.donoChave.slice(2));
    }

    const filtrosIntegrante: Prisma.IntegranteInscricaoWhereInput[] = [];
    if (userIds.size > 0) filtrosIntegrante.push({ userId: { in: [...userIds] } });
    if (depIds.size > 0) filtrosIntegrante.push({ dependenteId: { in: [...depIds] } });
    if (cpfs.size > 0) {
      filtrosIntegrante.push({
        cpf: { in: [...cpfs] },
        userId: null,
        dependenteId: null,
      });
    }

    const filtrosMatricula: Prisma.MatriculaWhereInput[] = [];
    if (userIds.size > 0) {
      filtrosMatricula.push({ userId: { in: [...userIds] }, dependenteId: null });
    }
    if (depIds.size > 0) {
      filtrosMatricula.push({ dependenteId: { in: [...depIds] } });
    }

    const [inscricoesRel, matriculasRel] = await Promise.all([
      filtrosIntegrante.length > 0 || escoposEspecificos.length > 0
        ? this.prisma.inscricao.findMany({
            where: {
              status: { in: STATUS_ATIVOS },
              ...(filtroModalidade
                ? { categoria: { modalidade: filtroModalidade } }
                : {}),
              OR: [
                ...(filtrosIntegrante.length > 0
                  ? [{ integrantes: { some: { OR: filtrosIntegrante } } }]
                  : []),
                ...(escoposEspecificos.length > 0
                  ? [{ id: { in: escoposEspecificos } }]
                  : []),
              ],
            },
            select: {
              id: true,
              protocolo: true,
              integrantes: {
                select: {
                  userId: true,
                  dependenteId: true,
                  cpf: true,
                  nomeCompleto: true,
                },
              },
              categoria: {
                select: {
                  nome: true,
                  modalidade: { select: { nome: true } },
                },
              },
            },
          })
        : Promise.resolve([]),
      !filtroModalidade && (filtrosMatricula.length > 0 || escoposEspecificos.length > 0)
        ? this.prisma.matricula.findMany({
            where: {
              status: { in: STATUS_MATRICULA_ATIVOS },
              OR: [
                ...filtrosMatricula,
                ...(escoposEspecificos.length > 0
                  ? [{ id: { in: escoposEspecificos } }]
                  : []),
              ],
            },
            select: {
              id: true,
              protocolo: true,
              userId: true,
              dependenteId: true,
              turma: {
                select: {
                  nome: true,
                  projeto: { select: { nome: true } },
                },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    const nomesMenoresPorCpf = new Map<string, string>();
    const vinculosPorChave = new Map<string, Set<string>>();
    const vinculoPorEscopo = new Map<
      string,
      { tipo: 'INSCRICAO' | 'MATRICULA'; rotulo: string }
    >();

    for (const insc of inscricoesRel) {
      const rotulo = `${insc.protocolo} · ${insc.categoria.modalidade.nome} · ${insc.categoria.nome}`;
      vinculoPorEscopo.set(insc.id, { tipo: 'INSCRICAO', rotulo });
      for (const integ of insc.integrantes) {
        if (!integ.userId && !integ.dependenteId) {
          nomesMenoresPorCpf.set(integ.cpf, integ.nomeCompleto);
        }
        const chave = donoChaveDoIntegrante(integ);
        const set = vinculosPorChave.get(chave) ?? new Set<string>();
        set.add(rotulo);
        vinculosPorChave.set(chave, set);
      }
    }

    for (const mat of matriculasRel) {
      const rotulo = `${mat.protocolo} · ${mat.turma.projeto.nome} · ${mat.turma.nome}`;
      vinculoPorEscopo.set(mat.id, { tipo: 'MATRICULA', rotulo });
      const chave = donoChaveDaMatricula(mat);
      const set = vinculosPorChave.get(chave) ?? new Set<string>();
      set.add(rotulo);
      vinculosPorChave.set(chave, set);
    }

    return { nomesMenoresPorCpf, vinculosPorChave, vinculoPorEscopo };
  }

  private serializar(
    d: DocAdminLinha,
    ctx: ContextoEnriquecimento,
  ): DocumentoAnaliseAdmin {
    let atleta: string;
    if (d.dependente) {
      atleta = `${d.dependente.nomeCompleto} (dependente de ${d.dependente.responsavel.nomeCompleto})`;
    } else if (d.usuario) {
      atleta = d.usuario.nomeCompleto;
    } else if (d.cpfAvulso) {
      const nomeMenor = ctx.nomesMenoresPorCpf.get(d.cpfAvulso);
      atleta = nomeMenor
        ? `${nomeMenor} (menor autorizado)`
        : 'Menor autorizado';
    } else {
      atleta = 'Participante';
    }

    let escopo: EscopoDocumentoAnalise = 'PERFIL';
    let vinculos: string[];
    if (d.escopo === ESCOPO_PERFIL) {
      escopo = 'PERFIL';
      vinculos = [...(ctx.vinculosPorChave.get(d.donoChave) ?? [])];
    } else {
      const ref = ctx.vinculoPorEscopo.get(d.escopo);
      escopo = ref?.tipo ?? 'INSCRICAO';
      vinculos = ref ? [ref.rotulo] : [];
    }

    return {
      id: d.id,
      tipo: d.tipo.nome,
      atleta,
      escopo,
      vinculos,
      status: d.status,
      motivoRecusa: d.motivoRecusa,
      mimeType: d.mimeType,
      nomeArquivo: d.nomeArquivo,
      enviadoEm: d.updatedAt.toISOString(),
    };
  }
}
