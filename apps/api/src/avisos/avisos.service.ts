import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hostDe, linkConfiavel, linksDoTexto, type AvisoInscritosAdmin } from '@festival-de-verao/shared-types';
import { AdminRole, Prisma } from '@prisma/client';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { STATUS_ATIVOS, STATUS_QUE_OCUPAM_VAGA } from '../common/constants/inscricao-vagas.constants';
import { FilaEmailService } from '../mail/fila-email.service';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { EnviarAvisoDto } from './dtos/enviar-aviso.dto';

interface Destinatario {
  email: string;
  nome: string;
}

/** Aviso em massa da organização para os inscritos de uma modalidade (ou de uma categoria dela). */
@Injectable()
export class AvisosService {
  private readonly logger = new Logger(AvisosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly fila: FilaEmailService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  async enviar(
    admin: AuthenticatedAdmin,
    dto: EnviarAvisoDto,
  ): Promise<{ destinatarios: number } | { id: string; destinatarios: number }> {
    const modalidade = await this.prisma.modalidade.findUnique({
      where: { id: dto.modalidadeId },
      select: { id: true, nome: true, coordenadorId: true, categorias: { select: { id: true, nome: true } } },
    });
    if (!modalidade) throw new NotFoundException('Modalidade não encontrada.');
    if (admin.role !== AdminRole.ADMIN && modalidade.coordenadorId !== admin.id) {
      throw new ForbiddenException('Você só pode avisar os inscritos das modalidades que coordena.');
    }
    if (admin.role !== AdminRole.ADMIN) this.exigirLinksConfiaveis(dto.mensagem);
    const categoria = dto.categoriaId ? modalidade.categorias.find((c) => c.id === dto.categoriaId) : null;
    if (dto.categoriaId && !categoria) throw new BadRequestException('A categoria não é desta modalidade.');

    const incluirFila = dto.incluirListaEspera === true;
    const inscricoes = await this.prisma.inscricao.findMany({
      where: {
        status: { in: incluirFila ? STATUS_ATIVOS : STATUS_QUE_OCUPAM_VAGA },
        ...(categoria ? { categoriaId: categoria.id } : { categoria: { modalidadeId: modalidade.id } }),
      },
      select: {
        id: true,
        user: { select: { email: true, nomeCompleto: true } },
        integrantes: { select: { user: { select: { email: true, nomeCompleto: true } } } },
      },
    });
    const pessoas = destinatariosSemRepetir(inscricoes);
    if (dto.previa) return { destinatarios: pessoas.length };
    if (pessoas.length === 0) throw new BadRequestException('Não há inscritos para avisar com essa escolha.');

    const aviso = await this.prisma.avisoInscritos.create({
      data: {
        adminId: admin.id,
        modalidadeId: modalidade.id,
        categoriaId: categoria?.id ?? null,
        assunto: dto.assunto,
        mensagem: dto.mensagem,
        incluiuListaEspera: incluirFila,
        destinatarios: pessoas.length,
      },
      select: { id: true },
    });
    const sobre = categoria ? `${modalidade.nome} · ${categoria.nome}` : modalidade.nome;
    const paragrafos = [`Aviso da organização sobre ${sobre}.`, ...paragrafosDe(dto.mensagem)];
    await this.fila.enfileirarVarios(
      pessoas.map((p) =>
        this.mail.montarAviso({
          para: p.email,
          nome: p.nome,
          assunto: dto.assunto,
          paragrafos,
          caminho: '/minha-conta/inscricoes',
          rotuloLink: 'Ver minhas inscrições',
        }),
      ),
      aviso.id,
    );
    // Começa a enviar já, sem segurar a resposta; o que falhar fica na fila para a próxima rodada.
    void this.fila.processar(new Date()).catch((erro: Error) => this.logger.error(`Falha ao enviar o aviso ${aviso.id}: ${erro.message}`));
    return { id: aviso.id, destinatarios: pessoas.length };
  }

  /** Gestor: só links do site, da Prefeitura ou do gov.br (a administração geral manda qualquer um). */
  private exigirLinksConfiaveis(mensagem: string): void {
    const site = (this.config.get<string>('FRONTEND_URL') ?? '')
      .split(',')
      .map((origem) => hostDe(origem.trim()))
      .filter((h): h is string => Boolean(h));
    const fora = linksDoTexto(mensagem).filter((l) => !linkConfiavel(l, site));
    if (fora.length > 0) {
      throw new BadRequestException(
        `O aviso tem link de fora do site da Prefeitura: ${fora.join(', ')}. Use links do site, da Prefeitura ou do gov.br, ou peça o envio à administração geral.`,
      );
    }
  }

  async listar(admin: AuthenticatedAdmin, eventoSlug: string): Promise<AvisoInscritosAdmin[]> {
    const where: Prisma.AvisoInscritosWhereInput = {
      modalidade: {
        evento: { slug: eventoSlug },
        ...(admin.role === AdminRole.ADMIN ? {} : { coordenadorId: admin.id }),
      },
    };
    const avisos = await this.prisma.avisoInscritos.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        assunto: true,
        mensagem: true,
        incluiuListaEspera: true,
        destinatarios: true,
        createdAt: true,
        admin: { select: { nome: true } },
        modalidade: { select: { nome: true } },
        categoria: { select: { nome: true } },
      },
    });
    const grupos = avisos.length
      ? await this.prisma.emailPendente.groupBy({
          by: ['avisoId', 'enviadoEm', 'falhouEm'],
          where: { avisoId: { in: avisos.map((a) => a.id) } },
          _count: { _all: true },
        })
      : [];
    return avisos.map((a) => {
      const meus = grupos.filter((g) => g.avisoId === a.id);
      const somar = (f: (g: (typeof meus)[number]) => boolean) => meus.filter(f).reduce((t, g) => t + g._count._all, 0);
      return {
        id: a.id,
        assunto: a.assunto,
        mensagem: a.mensagem,
        enviadoPor: a.admin.nome,
        modalidade: a.modalidade.nome,
        categoria: a.categoria?.nome ?? null,
        incluiuListaEspera: a.incluiuListaEspera,
        destinatarios: a.destinatarios,
        enviados: somar((g) => Boolean(g.enviadoEm)),
        pendentes: somar((g) => !g.enviadoEm && !g.falhouEm),
        falhas: somar((g) => Boolean(g.falhouEm)),
        criadoEm: a.createdAt.toISOString(),
      };
    });
  }
}

/** Responsável e atletas com conta própria de cada inscrição, um por e-mail (sem diferenciar maiúsculas). */
export function destinatariosSemRepetir(
  inscricoes: {
    user: { email: string; nomeCompleto: string };
    integrantes: { user: { email: string; nomeCompleto: string } | null }[];
  }[],
): Destinatario[] {
  const porEmail = new Map<string, Destinatario>();
  for (const i of inscricoes) {
    for (const u of [i.user, ...i.integrantes.map((m) => m.user)]) {
      if (!u) continue;
      const chave = u.email.trim().toLowerCase();
      if (!porEmail.has(chave)) porEmail.set(chave, { email: u.email.trim(), nome: u.nomeCompleto });
    }
  }
  return [...porEmail.values()];
}

/** Parágrafos da mensagem: separados por linha em branco; quebras simples viram espaço. */
function paragrafosDe(mensagem: string): string[] {
  return mensagem
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);
}
