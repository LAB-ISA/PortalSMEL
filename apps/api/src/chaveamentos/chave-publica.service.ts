import { Injectable, NotFoundException } from '@nestjs/common';
import {
  aoVivoDaChave,
  minhaChaveDaChave,
  montarChave,
  participantesDaEstrutura,
  type AoVivoCategoria,
  type AoVivoEvento,
  type EstruturaChave,
  type MinhaChave,
  type Placares,
  type SituacaoMinhaChave,
} from '@festival-de-verao/shared-types';
import { InscricaoStatus, PresencaStatus, Prisma, SituacaoParticipanteChave } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { agendaDe, contextoDosJogos } from './chaveamentos.service';

const estruturaDe = (row: { estrutura: Prisma.JsonValue | null }) => (row.estrutura as EstruturaChave | null) ?? null;
const placaresDe = (row: { placares: Prisma.JsonValue }) => (row.placares as Placares | null) ?? {};
const nomesDe = (participantes: { id: string; nome: string }[]) => Object.fromEntries(participantes.map((p) => [p.id, p.nome]));

/**
 * O chaveamento visto de fora do painel: o placar ao vivo da página do evento (público) e a "Minha chave" da conta do
 * atleta. Só leem; quem escreve é o ChaveamentosService.
 */
@Injectable()
export class ChavePublicaService {
  constructor(private readonly prisma: PrismaService) {}

  /** Categorias do evento com chave sorteada: o que vem a seguir e os últimos resultados. Nomes como na chave. */
  async aoVivo(eventoSlug: string): Promise<AoVivoEvento> {
    const evento = await this.prisma.evento.findFirst({ where: { slug: eventoSlug, publicado: true }, select: { id: true } });
    if (!evento) throw new NotFoundException('Evento não encontrado.');
    const chaves = await this.prisma.chaveamento.findMany({
      where: { categoria: { modalidade: { eventoId: evento.id, ativa: true } } },
      select: {
        estrutura: true,
        placares: true,
        agenda: true,
        participantes: { select: { id: true, nome: true } },
        categoria: { select: { id: true, nome: true, modalidade: { select: { nome: true, slug: true } } } },
      },
    });
    const categorias: AoVivoCategoria[] = [];
    for (const c of chaves) {
      const estrutura = estruturaDe(c);
      if (!estrutura) continue;
      const chave = montarChave(estrutura, placaresDe(c), nomesDe(c.participantes));
      categorias.push({
        categoriaId: c.categoria.id,
        categoria: c.categoria.nome,
        modalidade: c.categoria.modalidade.nome,
        modalidadeSlug: c.categoria.modalidade.slug,
        ...aoVivoDaChave(chave, agendaDe(c)),
      });
    }
    // Em andamento primeiro, depois as sorteadas e por fim as encerradas.
    const ordem = { em_andamento: 0, sorteado: 1, encerrado: 2 } as const;
    categorias.sort(
      (a, b) => ordem[a.situacao] - ordem[b.situacao] || a.modalidade.localeCompare(b.modalidade, 'pt-BR') || a.categoria.localeCompare(b.categoria, 'pt-BR'),
    );
    return { categorias, atualizadoEm: new Date().toISOString() };
  }

  /** A chave da inscrição do atleta: contra quem joga, quando e onde. Vale para o responsável e para integrantes com conta. */
  async minha(usuarioId: string, inscricaoId: string): Promise<MinhaChave> {
    const inscricao = await this.prisma.inscricao.findFirst({
      where: { id: inscricaoId, OR: [{ userId: usuarioId }, { integrantes: { some: { userId: usuarioId } } }] },
      select: {
        id: true,
        status: true,
        presencaDia: true,
        categoria: {
          select: {
            nome: true,
            dataHoraInicio: true,
            modalidade: { select: { nome: true, local: true, dataProva: true, evento: { select: { slug: true } } } },
          },
        },
      },
    });
    if (!inscricao) throw new NotFoundException('Inscrição não encontrada.');
    const { categoria } = inscricao;
    const chaveamento = await this.prisma.chaveamento.findFirst({
      where: { categoria: { inscricoes: { some: { id: inscricao.id } } } },
      select: {
        estrutura: true,
        placares: true,
        agenda: true,
        sorteadoEm: true,
        participantes: { select: { id: true, nome: true, inscricaoId: true, situacao: true } },
      },
    });
    const ctx = contextoDosJogos(categoria, { sorteadoEm: chaveamento?.sorteadoEm ?? null });
    const base = {
      inscricaoId: inscricao.id,
      eventoSlug: categoria.modalidade.evento.slug,
      modalidade: categoria.modalidade.nome,
      categoria: categoria.nome,
      dia: ctx.dataISO,
      horarioPadrao: ctx.horario === 'A definir' ? null : ctx.horario,
      local: ctx.local,
    };
    const semChave = (situacao: SituacaoMinhaChave, nome: string | null = null): MinhaChave => ({ ...base, situacao, nome, partidas: [], proxima: null });

    const presente = inscricao.status === InscricaoStatus.CONFIRMADA && inscricao.presencaDia === PresencaStatus.PRESENTE;
    const eu = chaveamento?.participantes.find((p) => p.inscricaoId === inscricao.id);
    const estrutura = chaveamento ? estruturaDe(chaveamento) : null;
    if (!chaveamento || !estrutura) return semChave(presente ? 'aguardando_sorteio' : 'aguardando_check_in', eu?.nome ?? null);
    if (!eu) return semChave('aguardando_check_in');
    if (eu.situacao === SituacaoParticipanteChave.DESISTENTE) return semChave('desistente', eu.nome);
    if (!participantesDaEstrutura(estrutura).includes(eu.id)) return semChave('lista_espera', eu.nome);

    const chave = montarChave(estrutura, placaresDe(chaveamento), nomesDe(chaveamento.participantes));
    return { ...base, nome: eu.nome, ...minhaChaveDaChave(chave, eu.id, agendaDe(chaveamento)) };
  }
}
