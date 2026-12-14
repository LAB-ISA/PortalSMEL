import { Injectable } from '@nestjs/common';
import type { Colocacao, ParticipacaoHistorico } from '@festival-de-verao/shared-types';
import { InscricaoStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const SELECAO = {
  userId: true,
  nomeCompleto: true,
  dependente: { select: { id: true, nomeCompleto: true } },
  inscricao: {
    select: {
      id: true,
      nomeEquipe: true,
      presencaDia: true,
      categoria: {
        select: {
          nome: true,
          modalidade: { select: { nome: true, evento: { select: { slug: true, nome: true, dataInicio: true } } } },
          resultado: { select: { publicado: true, classificacao: true } },
        },
      },
    },
  },
} satisfies Prisma.IntegranteInscricaoSelect;

export type LinhaHistorico = Prisma.IntegranteInscricaoGetPayload<{ select: typeof SELECAO }>;

/** Uma linha (integrante de uma inscrição confirmada) vira uma participação do histórico. */
export function mapearParticipacao(l: LinhaHistorico): ParticipacaoHistorico {
  const { inscricao } = l;
  const { categoria } = inscricao;
  const evento = categoria.modalidade.evento;
  const resultado = categoria.resultado;
  const colocado = resultado?.publicado
    ? ((resultado.classificacao as Colocacao[] | null) ?? []).find((c) => c.inscricaoId === inscricao.id)
    : undefined;
  const pessoa: ParticipacaoHistorico['pessoa'] = l.dependente
    ? { tipo: 'dependente', id: l.dependente.id, nome: l.dependente.nomeCompleto }
    : { tipo: 'eu', id: l.userId ?? '', nome: l.nomeCompleto };
  return {
    inscricaoId: inscricao.id,
    pessoa,
    evento: { slug: evento.slug, nome: evento.nome, ano: evento.dataInicio.getUTCFullYear() },
    modalidade: categoria.modalidade.nome,
    categoria: categoria.nome,
    nomeEquipe: inscricao.nomeEquipe,
    presenca: inscricao.presencaDia,
    colocacao: colocado?.posicao ?? null,
    certificado: inscricao.presencaDia === 'PRESENTE',
    dataProva: evento.dataInicio.toISOString().slice(0, 10),
  };
}

@Injectable()
export class HistoricoAtletaService {
  constructor(private readonly prisma: PrismaService) {}

  /** Participações confirmadas da pessoa e dos dependentes dela, da prova mais recente para a mais antiga. */
  async listar(userId: string): Promise<ParticipacaoHistorico[]> {
    const linhas = await this.prisma.integranteInscricao.findMany({
      where: {
        inscricao: { status: InscricaoStatus.CONFIRMADA },
        OR: [{ userId }, { dependente: { responsavelId: userId } }],
      },
      select: SELECAO,
    });
    const ordem = (p: ParticipacaoHistorico) => [p.evento.nome, p.modalidade, p.categoria].join(' ');
    return linhas
      .map(mapearParticipacao)
      .sort((a, b) => b.dataProva.localeCompare(a.dataProva) || ordem(a).localeCompare(ordem(b), 'pt-BR'));
  }
}
