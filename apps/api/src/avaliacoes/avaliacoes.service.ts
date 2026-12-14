import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  AvaliacaoInscricao,
  ResumoAvaliacoes,
  ResumoAvaliacoesModalidade,
} from '@festival-de-verao/shared-types';
import { AdminRole, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const MSG_JA_RESPONDIDA = 'Você já respondeu a pesquisa desta inscrição. Obrigado!';
const COMENTARIOS_POR_MODALIDADE = 30;

type LinhaAvaliacao = { nota: number; comentario: string | null; createdAt: Date };
type Admin = { id: string; role: AdminRole | 'ADMIN' | 'GESTOR_MODALIDADE' };

const media = (notas: number[]) =>
  notas.length ? Math.round((notas.reduce((s, n) => s + n, 0) / notas.length) * 10) / 10 : null;

const paraResposta = (a: LinhaAvaliacao): AvaliacaoInscricao => ({
  nota: a.nota,
  comentario: a.comentario,
  criadaEm: a.createdAt.toISOString(),
});

/** O que o detalhe da inscrição mostra depois da prova: presença (certificado e pesquisa) e a resposta da pesquisa. */
export function participacao(i: {
  status: string;
  presencaDia: string;
  avaliacao?: LinhaAvaliacao | null;
}): { presente: boolean; avaliacao: AvaliacaoInscricao | null } {
  return {
    presente: i.status === 'CONFIRMADA' && i.presencaDia === 'PRESENTE',
    avaliacao: i.avaliacao ? paraResposta(i.avaliacao) : null,
  };
}

/**
 * Pesquisa de satisfação: o responsável pela inscrição dá uma nota de 1 a 5 (e um comentário, se quiser) depois da
 * prova, quando o check-in marcou presença. O painel vê a média, a distribuição e os comentários por modalidade.
 */
@Injectable()
export class AvaliacoesService {
  constructor(private readonly prisma: PrismaService) {}

  async avaliar(
    usuarioId: string,
    inscricaoId: string,
    dto: { nota: number; comentario?: string | null },
  ): Promise<AvaliacaoInscricao> {
    const i = await this.prisma.inscricao.findUnique({
      where: { id: inscricaoId },
      select: { userId: true, status: true, presencaDia: true, avaliacao: { select: { id: true } } },
    });
    // Só quem fez a inscrição responde; para os outros ela "não existe" (sem revelar que existe).
    if (!i || i.userId !== usuarioId) throw new NotFoundException('Inscrição não encontrada.');
    if (!participacao({ status: i.status, presencaDia: i.presencaDia }).presente) {
      throw new ConflictException('A pesquisa abre depois da prova, para quem teve a presença marcada no check-in.');
    }
    if (i.avaliacao) throw new ConflictException(MSG_JA_RESPONDIDA);

    try {
      const criada = await this.prisma.avaliacaoInscricao.create({
        data: { inscricaoId, nota: dto.nota, comentario: dto.comentario?.trim() || null },
        select: { nota: true, comentario: true, createdAt: true },
      });
      return paraResposta(criada);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException(MSG_JA_RESPONDIDA);
      }
      throw e;
    }
  }

  async resumo(admin: Admin, eventoSlug: string): Promise<ResumoAvaliacoes> {
    const evento = await this.prisma.evento.findUnique({ where: { slug: eventoSlug }, select: { id: true } });
    if (!evento) throw new NotFoundException('Evento não encontrado.');
    // Gestor vê só o que coordena (mesma regra do resto do painel).
    const doEvento: Prisma.ModalidadeWhereInput = {
      eventoId: evento.id,
      ...(admin.role === AdminRole.ADMIN ? {} : { coordenadorId: admin.id }),
    };

    const [modalidades, linhas, presentes] = await Promise.all([
      this.prisma.modalidade.findMany({ where: doEvento, select: { id: true, nome: true }, orderBy: { nome: 'asc' } }),
      this.prisma.avaliacaoInscricao.findMany({
        where: { inscricao: { categoria: { modalidade: doEvento } } },
        select: {
          nota: true,
          comentario: true,
          createdAt: true,
          inscricao: { select: { categoria: { select: { nome: true, modalidadeId: true } } } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.inscricao.count({
        where: { status: 'CONFIRMADA', presencaDia: 'PRESENTE', categoria: { modalidade: doEvento } },
      }),
    ]);

    const porModalidade: ResumoAvaliacoesModalidade[] = modalidades
      .map((m) => {
        const daqui = linhas.filter((l) => l.inscricao.categoria.modalidadeId === m.id);
        const distribuicao: ResumoAvaliacoesModalidade['distribuicao'] = [0, 0, 0, 0, 0];
        for (const l of daqui) distribuicao[l.nota - 1] += 1;
        return {
          modalidadeId: m.id,
          modalidade: m.nome,
          total: daqui.length,
          media: media(daqui.map((l) => l.nota)),
          distribuicao,
          comentarios: daqui
            .filter((l) => l.comentario?.trim())
            .slice(0, COMENTARIOS_POR_MODALIDADE)
            .map((l) => ({
              nota: l.nota,
              comentario: l.comentario!,
              categoria: l.inscricao.categoria.nome,
              criadaEm: l.createdAt.toISOString(),
            })),
        };
      })
      .filter((m) => m.total > 0);

    return { total: linhas.length, media: media(linhas.map((l) => l.nota)), presentes, modalidades: porModalidade };
  }
}
