import { Injectable, NotFoundException, ServiceUnavailableException, type MessageEvent } from '@nestjs/common';
import { catchError, debounceTime, defer, distinctUntilChanged, EMPTY, filter, finalize, from, interval, map, merge, Observable, switchMap, throwError } from 'rxjs';
import {
  aoVivoDaChave,
  minhaChaveDaChave,
  montarChave,
  participantesDaEstrutura,
  type AoVivoCategoria,
  type AoVivoEvento,
  type VersaoAoVivo,
  type EstruturaChave,
  type MinhaChave,
  type Placares,
  type SituacaoMinhaChave,
  aoVivoDaProva,
  minhaProva,
  participantesDaProva,
} from '@festival-de-verao/shared-types';
import { InscricaoStatus, PresencaStatus, Prisma, SituacaoParticipanteChave } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AoVivoCache, versaoDoAoVivo } from './ao-vivo.cache';
import { agendaDe, contextoDosJogos, provaDe } from './chaveamentos.service';
import { PARTIDA_REGISTRO, registrosDe } from './placar-registro';

/** Telas ligadas ao mesmo tempo ao aviso de mudança; acima disso a página usa a consulta periódica. */
export const MAX_TELAS_LIGADAS = 4_000;
/** Sinal de vida para o proxy não fechar a conexão parada. */
const SINAL_DE_VIDA_MS = 25_000;

const estruturaDe = (row: { estrutura: Prisma.JsonValue | null }) => (row.estrutura as EstruturaChave | null) ?? null;
const placaresDe = (row: { placares: Prisma.JsonValue }) => (row.placares as Placares | null) ?? {};
const nomesDe = (participantes: { id: string; nome: string }[]) => Object.fromEntries(participantes.map((p) => [p.id, p.nome]));

/**
 * O chaveamento visto de fora do painel: o placar ao vivo da página do evento (público) e a "Minha chave" da conta do
 * atleta. Só leem; quem escreve é o ChaveamentosService.
 */
@Injectable()
export class ChavePublicaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: AoVivoCache,
  ) {}

  /**
   * Categorias do evento com chave sorteada: em andamento, o que vem a seguir e os últimos resultados. Passa pelo
   * cache curto (AoVivoCache): uma leitura do banco atende todo mundo que pedir nos próximos segundos.
   */
  aoVivo(eventoSlug: string): Promise<AoVivoEvento> {
    return this.cache.obter(eventoSlug, () => this.montarAoVivo(eventoSlug));
  }

  private telas = 0;

  /**
   * Aviso por SSE: manda a versão atual ao ligar e, depois, a cada mudança do evento. Vai só a versão; a página busca o
   * conteúdo no cache. Todas as telas dividem a mesma leitura do banco.
   */
  avisos(eventoSlug: string): Observable<MessageEvent> {
    return defer(() => {
      if (this.telas >= MAX_TELAS_LIGADAS) return throwError(() => new ServiceUnavailableException('Muitas telas ligadas agora.'));
      this.telas++;
      const versao = () => from(this.versaoAoVivo(eventoSlug));
      const mudancas = this.cache.mudancas.pipe(
        filter((slug) => slug === eventoSlug),
        debounceTime(200),
        switchMap(() => versao().pipe(catchError(() => EMPTY))),
      );
      return merge(
        merge(mudancas, versao()).pipe(
          distinctUntilChanged((x, y) => x.versao === y.versao),
          map((data) => ({ data }) as MessageEvent),
        ),
        interval(SINAL_DE_VIDA_MS).pipe(map(() => ({ type: 'sinal', data: '' }) as MessageEvent)),
      ).pipe(finalize(() => this.telas--));
    });
  }

  /** Só a versão do placar ao vivo: a página pública pergunta isto e só se remonta quando muda. */
  async versaoAoVivo(eventoSlug: string): Promise<VersaoAoVivo> {
    return { versao: (await this.aoVivo(eventoSlug)).versao };
  }

  private async montarAoVivo(eventoSlug: string): Promise<AoVivoEvento> {
    const evento = await this.prisma.evento.findFirst({ where: { slug: eventoSlug, publicado: true }, select: { id: true } });
    if (!evento) throw new NotFoundException('Evento não encontrado.');
    const chaves = await this.prisma.chaveamento.findMany({
      where: { categoria: { modalidade: { eventoId: evento.id, ativa: true } } },
      select: {
        estrutura: true,
        placares: true,
        agenda: true,
        updatedAt: true,
        participantes: { select: { id: true, nome: true } },
        partidas: { select: PARTIDA_REGISTRO },
        prova: { select: { dados: true } },
        categoria: { select: { id: true, nome: true, modalidade: { select: { nome: true, slug: true } } } },
      },
    });
    const categorias: AoVivoCategoria[] = [];
    let ultimaMudanca = 0;
    for (const c of chaves) {
      const estrutura = estruturaDe(c);
      const prova = provaDe(c);
      if (!estrutura && !prova) continue;
      ultimaMudanca = Math.max(ultimaMudanca, c.updatedAt.getTime());
      categorias.push({
        categoriaId: c.categoria.id,
        categoria: c.categoria.nome,
        modalidade: c.categoria.modalidade.nome,
        modalidadeSlug: c.categoria.modalidade.slug,
        ...(estrutura
          ? aoVivoDaChave(montarChave(estrutura, placaresDe(c), nomesDe(c.participantes)), agendaDe(c), 4, registrosDe(c.partidas))
          : aoVivoDaProva(prova!, nomesDe(c.participantes), agendaDe(c))),
      });
    }
    // Em andamento primeiro, depois as sorteadas e por fim as encerradas.
    const ordem = { em_andamento: 0, sorteado: 1, encerrado: 2 } as const;
    categorias.sort(
      (a, b) => ordem[a.situacao] - ordem[b.situacao] || a.modalidade.localeCompare(b.modalidade, 'pt-BR') || a.categoria.localeCompare(b.categoria, 'pt-BR'),
    );
    const atualizadoEm = new Date(ultimaMudanca || Date.now()).toISOString();
    return { categorias, atualizadoEm, versao: versaoDoAoVivo({ categorias, atualizadoEm }) };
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
        prova: { select: { dados: true } },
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
    const prova = chaveamento ? provaDe(chaveamento) : null;
    if (!chaveamento || (!estrutura && !prova)) return semChave(presente ? 'aguardando_sorteio' : 'aguardando_check_in', eu?.nome ?? null);
    if (!eu) return semChave('aguardando_check_in');
    if (eu.situacao === SituacaoParticipanteChave.DESISTENTE) return semChave('desistente', eu.nome);
    if (!(estrutura ? participantesDaEstrutura(estrutura) : participantesDaProva(prova!)).includes(eu.id)) return semChave('lista_espera', eu.nome);
    if (!estrutura) return { ...base, nome: eu.nome, ...minhaProva(prova!, eu.id, nomesDe(chaveamento.participantes), agendaDe(chaveamento)) };

    const chave = montarChave(estrutura, placaresDe(chaveamento), nomesDe(chaveamento.participantes));
    return { ...base, nome: eu.nome, ...minhaChaveDaChave(chave, eu.id, agendaDe(chaveamento)) };
  }
}
