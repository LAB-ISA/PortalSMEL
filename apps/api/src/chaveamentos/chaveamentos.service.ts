import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  montarChave,
  participantesDaEstrutura,
  resultadoDaChave,
  partidasDaChave,
  partidasDoParticipante,
  sortear,
  substituirNaEstrutura,
  validarConfigSorteio,
  validarPlacar,
  textoDasRegras,
  validarRegrasSets,
  textoAgenda,
  placarFinal,
  textoDoPlacar,
  tipoDaAlteracao,
  estadoAtual,
  ROTULO_ALTERACAO_PLACAR,
  ROTULO_ESTADO_PARTIDA,
  type CorrecaoPendente,
  type EstadoPartida,
  MAX_HORARIO_PARTIDA,
  MAX_QUADRA_PARTIDA,
  type Agenda,
  type AlteracaoPlacar,
  type ChaveamentoAdmin,
  type ContextoResultado,
  type EstruturaChave,
  type Placar,
  type Placares,
  type ResumoChaveamento,
  type SituacaoChaveamento,
  type TipoAlteracaoPlacar,
  BATERIA_ID,
  classificacaoDaProva,
  montarProva,
  participantesDaProva,
  provaEncerrada,
  rotuloDaBateria,
  salvarBateria,
  substituirNaProva,
  tabelaDaBateria,
  temMarca,
  textoDaProva,
  validarMarcas,
  validarRegrasProva,
  nomesUnicos,
  type Marca,
  type Prova,
  chaveNome,
} from '@festival-de-verao/shared-types';
import {
  AdminRole,
  InscricaoStatus,
  PresencaStatus,
  Prisma,
  SituacaoParticipanteChave,
} from '@prisma/client';
import type { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { HistoricoService } from '../historico/historico.service';
import { ligarClassificacao, preferidosDaChave } from '../resultados/ligar-classificacao';
import { PrismaService } from '../prisma/prisma.service';
import { AoVivoCache } from './ao-vivo.cache';
import { conferirVersao, PARTIDA_REGISTRO, registrosDe, semSinal, type PartidaRegistroRow } from './placar-registro';
import {
  AcaoPartidaDto,
  AgendaPartidaDto,
  AtualizarParticipanteChaveDto,
  NovoParticipanteChaveDto,
  partidaIdValido,
  PlacarDto,
  SortearChaveamentoDto,
  SubstituirParticipanteDto,
  RegrasSetsDto,
  RegrasProvaDto,
  SalvarBateriaDto,
} from './chaveamentos.dto';

type Tx = Prisma.TransactionClient;

const CATEGORIA = {
  id: true,
  nome: true,
  dataHoraInicio: true,
  modalidade: {
    select: {
      nome: true,
      slug: true,
      local: true,
      dataProva: true,
      coordenadorId: true,
      evento: { select: { slug: true } },
    },
  },
} as const;

const PARTICIPANTE = {
  id: true,
  nome: true,
  inscricaoId: true,
  cabecaDeChave: true,
  situacao: true,
  substitutoId: true,
  inscricao: { select: { protocolo: true, status: true, presencaDia: true } },
} as const;

/** O chaveamento como o serviço trabalha: com os participantes e o registro de cada partida (versão, hora). */
const INCLUIR = { participantes: { select: PARTICIPANTE }, partidas: { select: PARTIDA_REGISTRO }, prova: { select: { dados: true } } } as const;

type CategoriaRow = Prisma.CategoriaGetPayload<{ select: typeof CATEGORIA }>;
type ChaveamentoRow = Prisma.ChaveamentoGetPayload<{ include: typeof INCLUIR }>;

/** A partida como está agora, para decidir o que a operação pode fazer. */
interface SituacaoDaPartida {
  estado: EstadoPartida;
  placar: Placar | null;
  registro: PartidaRegistroRow | undefined;
}

/** O que uma operação muda. O que não vier fica como está. */
interface Mudanca {
  tipo: TipoAlteracaoPlacar;
  estado: EstadoPartida;
  /** Novo placar do bloco (null apaga). */
  placar?: Placar | null;
  /** 'eu' passa o controle para quem fez a operação; null deixa a partida sem responsável. */
  responsavel?: 'eu' | null;
  correcao?: CorrecaoPendente | null;
  motivo?: string | null;
  /** Entra também no Histórico de ações do painel (pontos soltos ficam só no histórico do placar). */
  noHistoricoGeral: boolean;
}

/** Nome que aparece na chave: o da equipe, ou os atletas ("Ana e Bia"). */
export function nomeDaInscricao(i: { nomeEquipe: string | null; integrantes: { nomeCompleto: string }[] }): string {
  const nome = i.nomeEquipe?.trim() || i.integrantes.map((m) => m.nomeCompleto).join(' e ');
  return (nome || 'Sem nome').slice(0, 200);
}

const presente = (i: { status: InscricaoStatus; presencaDia: PresencaStatus } | null) =>
  !!i && i.status === InscricaoStatus.CONFIRMADA && i.presencaDia === PresencaStatus.PRESENTE;

function estruturaDe(row: { estrutura: Prisma.JsonValue | null }): EstruturaChave | null {
  return (row.estrutura as EstruturaChave | null) ?? null;
}
export function provaDe(row: { prova?: { dados: Prisma.JsonValue } | null }): Prova | null {
  return (row.prova?.dados as unknown as Prova | undefined) ?? null;
}
/** Quem está na chave ou nas baterias. */
function naDisputa(row: { estrutura: Prisma.JsonValue | null; prova?: { dados: Prisma.JsonValue } | null }): string[] {
  const estrutura = estruturaDe(row);
  if (estrutura) return participantesDaEstrutura(estrutura);
  const prova = provaDe(row);
  return prova ? participantesDaProva(prova) : [];
}
/** Já tem placar ou resultado de bateria: a lista e o sorteio não mudam mais. */
function comecou(row: { placares: Prisma.JsonValue; prova?: { dados: Prisma.JsonValue } | null }): boolean {
  const prova = provaDe(row);
  return Object.keys(placaresDe(row)).length > 0 || (!!prova && temMarca(prova));
}
function placaresDe(row: { placares: Prisma.JsonValue }): Placares {
  return (row.placares as Placares | null) ?? {};
}
export function agendaDe(row: { agenda: Prisma.JsonValue | null }): Agenda {
  return (row.agenda as Agenda | null) ?? {};
}

/**
 * Chaveamento das categorias. O sorteio é só entre quem está "no sorteio" (vem do check-in ou foi cadastrado à mão);
 * quem chega depois do sorteio vai para a lista de espera. Antes do primeiro placar o sorteio pode ser refeito, e aí
 * entram os incluídos; depois dele a chave trava e só dá para trocar um desistente por alguém da espera.
 */
@Injectable()
export class ChaveamentosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly historico: HistoricoService,
    private readonly aoVivo: AoVivoCache,
  ) {}

  // ---------- leitura ----------

  async listar(eventoSlug: string, admin: AuthenticatedAdmin): Promise<ResumoChaveamento[]> {
    const modalidade: Prisma.ModalidadeWhereInput = { evento: { slug: eventoSlug } };
    if (admin.role !== AdminRole.ADMIN) modalidade.coordenadorId = admin.id;
    const categorias = await this.prisma.categoria.findMany({
      where: { modalidade },
      orderBy: [{ modalidade: { nome: 'asc' } }, { createdAt: 'asc' }],
      select: {
        id: true,
        nome: true,
        modalidade: { select: { nome: true, slug: true } },
        chaveamento: {
          select: {
            formato: true,
            estrutura: true,
            placares: true,
            prova: { select: { dados: true } },
            _count: { select: { participantes: { where: { situacao: SituacaoParticipanteChave.ESPERA } } } },
          },
        },
      },
    });
    const presentes = await this.prisma.inscricao.groupBy({
      by: ['categoriaId'],
      where: {
        categoriaId: { in: categorias.map((c) => c.id) },
        status: InscricaoStatus.CONFIRMADA,
        presencaDia: PresencaStatus.PRESENTE,
      },
      _count: { _all: true },
    });
    const porCategoria = new Map(presentes.map((p) => [p.categoriaId, p._count._all]));

    return categorias.map((c) => {
      const ch = c.chaveamento;
      const estrutura = ch ? estruturaDe(ch) : null;
      let situacao: SituacaoChaveamento = 'sem_sorteio';
      let aoVivo = 0;
      if (ch && estrutura) {
        const placares = placaresDe(ch);
        aoVivo = Object.values(placares).filter((p) => !placarFinal(p)).length;
        if (!Object.keys(placares).length) situacao = 'sorteado';
        else situacao = montarChave(estrutura, placares, {}).campeao ? 'encerrado' : 'em_andamento';
      }
      const prova = ch ? provaDe(ch) : null;
      if (prova) {
        situacao = provaEncerrada(prova) ? 'encerrado' : temMarca(prova) ? 'em_andamento' : 'sorteado';
        aoVivo = prova.fases.flat().filter((b) => b.estado === 'em_andamento').length;
      }
      return {
        categoriaId: c.id,
        categoria: c.nome,
        modalidade: c.modalidade.nome,
        modalidadeSlug: c.modalidade.slug,
        presentes: porCategoria.get(c.id) ?? 0,
        situacao,
        formato: estrutura ? estrutura.formato : null,
        prova: prova?.regras.tipo ?? null,
        espera: ch?._count.participantes ?? 0,
        aoVivo,
      };
    });
  }

  /**
   * Chaveamento da categoria, já com quem fez check-in desde a última vez. Só escreve quando há novidade (o telão
   * chama isto a cada poucos segundos).
   */
  async obter(categoriaId: string, admin: AuthenticatedAdmin): Promise<ChaveamentoAdmin> {
    const categoria = await this.categoria(categoriaId, admin);
    const [atual, checkins] = await Promise.all([
      this.prisma.chaveamento.findUnique({
        where: { categoriaId },
        include: INCLUIR,
      }),
      this.checkins(this.prisma, categoriaId),
    ]);
    if (atual && !this.precisaSincronizar(atual, checkins)) return this.mapear(categoria, atual);
    return this.transacao(async (tx) => {
      const row = await this.travar(tx, categoriaId);
      return this.mapear(categoria, row);
    });
  }

  // ---------- participantes ----------

  async adicionar(categoriaId: string, dto: NovoParticipanteChaveDto, admin: AuthenticatedAdmin) {
    const categoria = await this.categoria(categoriaId, admin);
    return this.transacao(async (tx) => {
      const row = await this.travar(tx, categoriaId);
      if (row.participantes.length >= 256) throw new BadRequestException('Esta chave já tem participantes demais.');
      await tx.participanteChave.create({
        data: {
          chaveamentoId: row.id,
          nome: dto.nome,
          situacao: row.sorteadoEm ? SituacaoParticipanteChave.ESPERA : SituacaoParticipanteChave.NO_SORTEIO,
        },
      });
      return this.mapear(categoria, await this.recarregar(tx, row.id));
    });
  }

  async atualizarParticipante(participanteId: string, dto: AtualizarParticipanteChaveDto, admin: AuthenticatedAdmin) {
    const { categoriaId } = await this.donoDoParticipante(participanteId);
    const categoria = await this.categoria(categoriaId, admin);
    return this.transacao(async (tx) => {
      const row = await this.travar(tx, categoriaId);
      const p = row.participantes.find((x) => x.id === participanteId);
      if (!p) throw new NotFoundException('Participante não encontrado.');
      if (p.situacao === SituacaoParticipanteChave.DESISTENTE) {
        throw new BadRequestException('Este participante desistiu e já foi substituído.');
      }
      const travado = comecou(row);
      const data: Prisma.ParticipanteChaveUpdateInput = {};

      if (dto.cabecaDeChave !== undefined && dto.cabecaDeChave !== p.cabecaDeChave) {
        if (travado) throw new ConflictException('A chave já tem placar: cabeça de chave não muda mais.');
        data.cabecaDeChave = dto.cabecaDeChave;
      }
      if (dto.situacao && dto.situacao !== p.situacao) {
        if (travado) {
          throw new ConflictException(
            dto.situacao === 'NO_SORTEIO'
              ? 'A chave já tem placar: não dá mais para incluir ninguém. Use a substituição de um desistente.'
              : 'A chave já tem placar: para tirar alguém, substitua por alguém da lista de espera.',
          );
        }
        if (dto.situacao === 'NO_SORTEIO' && p.inscricao && !presente(p.inscricao)) {
          throw new BadRequestException('Esta inscrição não está com o check-in feito.');
        }
        data.situacao = dto.situacao;
      }
      if (Object.keys(data).length) await tx.participanteChave.update({ where: { id: p.id }, data });
      return this.mapear(categoria, await this.recarregar(tx, row.id));
    });
  }

  /** Apaga um participante cadastrado à mão que não está na chave. */
  async remover(participanteId: string, admin: AuthenticatedAdmin) {
    const { categoriaId } = await this.donoDoParticipante(participanteId);
    const categoria = await this.categoria(categoriaId, admin);
    return this.transacao(async (tx) => {
      const row = await this.travar(tx, categoriaId);
      const p = row.participantes.find((x) => x.id === participanteId);
      if (!p) throw new NotFoundException('Participante não encontrado.');
      if (p.inscricaoId) {
        throw new BadRequestException('Quem veio do check-in não é apagado: mande para a lista de espera ou desfaça o check-in.');
      }
      if (naDisputa(row).includes(p.id)) {
        throw new BadRequestException('Este participante está na chave. Substitua-o ou refaça o sorteio antes.');
      }
      if (p.situacao === SituacaoParticipanteChave.DESISTENTE) {
        throw new BadRequestException('Desistentes ficam no registro da chave.');
      }
      await tx.participanteChave.delete({ where: { id: p.id } });
      return this.mapear(categoria, await this.recarregar(tx, row.id));
    });
  }

  // ---------- sets ----------

  /** Como as partidas da categoria são disputadas. Só muda antes do primeiro placar. */
  async salvarRegras(categoriaId: string, dto: RegrasSetsDto, admin: AuthenticatedAdmin) {
    const categoria = await this.categoria(categoriaId, admin);
    const regras = dto.emSets
      ? { melhorDe: dto.melhorDe ?? 0, pontos: dto.pontos ?? 0, pontosDecisivo: dto.pontosDecisivo ?? 0, vantagem: dto.vantagem ?? 0, teto: dto.teto ?? null }
      : null;
    const erros = regras ? validarRegrasSets(regras) : [];
    if (erros.length) throw new BadRequestException(erros);
    const resposta = await this.transacao(async (tx) => {
      const row = await this.travar(tx, categoriaId);
      const estrutura = estruturaDe(row);
      if (!estrutura) throw new BadRequestException('Faça o sorteio antes de escolher a forma de disputa.');
      if (Object.keys(placaresDe(row)).length) {
        throw new ConflictException('A chave já tem placar: a forma de disputa não pode mais mudar.');
      }
      await tx.chaveamento.update({ where: { id: row.id }, data: { estrutura: { ...estrutura, regras } as unknown as Prisma.InputJsonValue } });
      return this.mapear(categoria, await this.recarregar(tx, row.id));
    });
    this.aoVivo.invalidar(categoria.modalidade.evento.slug);
    await this.historico.registrar(admin, {
      tipo: 'chaveamento_regras',
      alvo: 'categoria',
      alvoId: categoriaId,
      descricao: `${categoria.modalidade.nome} · ${categoria.nome}: ${textoDasRegras(regras)}.`.slice(0, 500),
    });
    return resposta;
  }

  // ---------- sorteio ----------

  async sortear(categoriaId: string, dto: SortearChaveamentoDto, admin: AuthenticatedAdmin) {
    const categoria = await this.categoria(categoriaId, admin);
    const config = {
      formato: dto.formato,
      grupos: dto.formato === 'GRUPOS_MATA_MATA' ? (dto.grupos ?? null) : null,
      classificados: dto.formato === 'GRUPOS_MATA_MATA' ? (dto.classificados ?? null) : null,
    };
    const { resposta, refeito, quantidade } = await this.transacao(async (tx) => {
      const row = await this.travar(tx, categoriaId);
      if (comecou(row)) {
        throw new ConflictException('A chave já tem placar e está travada: o sorteio não pode mais ser refeito.');
      }
      if (row.prova) await tx.prova.deleteMany({ where: { chaveamentoId: row.id } });
      const noSorteio = row.participantes.filter((p) => p.situacao === SituacaoParticipanteChave.NO_SORTEIO);
      const erros = validarConfigSorteio(noSorteio.length, config);
      if (erros.length) throw new BadRequestException(erros);

      const estrutura = sortear(noSorteio.map((p) => ({ id: p.id, cabecaDeChave: p.cabecaDeChave })), config);
      // Refazer o sorteio não muda o regulamento.
      estrutura.regras = estruturaDe(row)?.regras ?? null;
      await tx.chaveamento.update({
        where: { id: row.id },
        data: {
          formato: config.formato,
          grupos: config.grupos,
          classificados: config.classificados,
          estrutura: estrutura as unknown as Prisma.InputJsonValue,
          placares: {},
          // As partidas mudam com um novo sorteio: hora e quadra antigas não valem mais.
          agenda: Prisma.JsonNull,
          sorteadoEm: new Date(),
          sorteios: { increment: 1 },
        },
      });
      // As partidas do sorteio anterior deixam de existir (não têm placar: a chave só é refeita antes do primeiro).
      // O histórico delas fica.
      await tx.partidaPlacar.deleteMany({ where: { chaveamentoId: row.id } });
      const atualizado = await this.recarregar(tx, row.id);
      await this.sincronizarResultado(tx, categoria, atualizado, admin);
      return {
        resposta: this.mapear(categoria, atualizado),
        refeito: row.sorteios > 0,
        quantidade: noSorteio.length,
      };
    });
    this.aoVivo.invalidar(categoria.modalidade.evento.slug);
    await this.historico.registrar(admin, {
      tipo: 'chaveamento_sorteado',
      alvo: 'categoria',
      alvoId: categoriaId,
      descricao: `${refeito ? 'Sorteio refeito' : 'Sorteio feito'} em ${categoria.modalidade.nome} · ${categoria.nome}: ${quantidade} participantes, ${resposta.estrutura ? rotuloFormato(resposta.estrutura) : ''}.`,
    });
    return resposta;
  }

  // ---------- placares e controle das partidas ----------

  /**
   * Lança, corrige ou (com `dto` null) apaga o placar de uma partida. Placar com `finalizada: false` é o parcial: só
   * entra com a partida em andamento, não avança na chave nem vai para os Resultados. Placar final numa partida ainda
   * programada é o lançamento direto do resultado. Partida finalizada só a Administração muda aqui; o Gestor pede
   * correção (acaoPartida).
   */
  async salvarPlacar(
    categoriaId: string,
    partidaId: string,
    dto: PlacarDto | null,
    admin: AuthenticatedAdmin,
    versaoEsperada?: number | null,
    operacaoId?: string,
  ) {
    const placar: Placar | null = dto ? placarDoDto(dto) : null;
    return this.operar(categoriaId, partidaId, admin, versaoEsperada, operacaoId, (atual) => {
      const tipo = tipoDaAlteracao(atual.placar, placar);
      // Mesmo placar de novo: nada muda, nada é registrado.
      if (!tipo) return null;
      if (atual.estado === 'em_revisao') {
        throw new ConflictException('Há um pedido de correção aguardando a Administração. Aprove ou recuse antes.');
      }
      if (atual.estado === 'finalizada') {
        if (admin.role !== AdminRole.ADMIN) {
          throw new ForbiddenException('Partida finalizada: peça a correção para a Administração aprovar.');
        }
      } else {
        this.exigirControle(atual, admin);
      }
      if (atual.estado === 'pausada') throw new ConflictException('A partida está pausada. Retome antes de mudar o placar.');
      if (placar && !placarFinal(placar) && atual.estado === 'programada') {
        throw new ConflictException('Inicie a partida antes de marcar pontos.');
      }
      return {
        tipo,
        placar,
        estado: estadoAtual('', placar),
        responsavel: !placar ? null : atual.estado === 'em_andamento' ? 'eu' : undefined,
        noHistoricoGeral: tipo !== 'parcial',
      };
    });
  }

  /** Iniciar, pausar, retomar, finalizar, assumir, liberar e o pedido de correção com aprovação. */
  async acaoPartida(categoriaId: string, partidaId: string, dto: AcaoPartidaDto, admin: AuthenticatedAdmin) {
    return this.operar(categoriaId, partidaId, admin, dto.versao, dto.operacaoId, (atual): Mudanca | null => {
      const agora = ROTULO_ESTADO_PARTIDA[atual.estado].toLowerCase();
      const exigirEstado = (...estados: EstadoPartida[]) => {
        if (!estados.includes(atual.estado)) throw new ConflictException(`Não dá para fazer isso: a partida está ${agora}.`);
      };
      const exigirAdministrador = () => {
        if (admin.role !== AdminRole.ADMIN) throw new ForbiddenException('Só a Administração aprova ou recusa correções.');
      };
      const motivo = dto.motivo?.trim() || null;
      switch (dto.acao) {
        case 'iniciar':
          if (atual.estado !== 'programada') throw new ConflictException(`Esta partida já foi iniciada: está ${agora}.`);
          return {
            tipo: 'iniciado',
            estado: 'em_andamento',
            placar: { a: 0, b: 0, desempate: null, penaltis: null, finalizada: false },
            responsavel: 'eu',
            noHistoricoGeral: true,
          };
        case 'pausar':
          exigirEstado('em_andamento');
          this.exigirControle(atual, admin);
          return { tipo: 'pausado', estado: 'pausada', responsavel: 'eu', noHistoricoGeral: true };
        case 'retomar':
          exigirEstado('pausada');
          this.exigirControle(atual, admin);
          return { tipo: 'retomado', estado: 'em_andamento', responsavel: 'eu', noHistoricoGeral: true };
        case 'finalizar': {
          if (atual.estado === 'finalizada' || atual.estado === 'em_revisao') {
            throw new ConflictException('Esta partida já foi finalizada.');
          }
          exigirEstado('em_andamento', 'pausada');
          this.exigirControle(atual, admin);
          const placar = dto.placar ? placarDoDto({ ...dto.placar, finalizada: true }) : { ...atual.placar!, finalizada: true };
          return { tipo: 'finalizado', estado: 'finalizada', placar, responsavel: 'eu', noHistoricoGeral: true };
        }
        case 'assumir': {
          exigirEstado('em_andamento', 'pausada');
          const r = atual.registro;
          if (r?.responsavelId === admin.id) return null;
          if (admin.role !== AdminRole.ADMIN && r?.responsavelId && !semSinal(r.responsavelVistoEm)) {
            throw new ConflictException(`${r.responsavelNome ?? 'Outra pessoa'} está controlando esta partida.`);
          }
          return {
            tipo: 'assumido',
            estado: atual.estado,
            responsavel: 'eu',
            motivo: r?.responsavelNome ? `Antes com ${r.responsavelNome}` : null,
            noHistoricoGeral: true,
          };
        }
        case 'liberar':
          exigirEstado('em_andamento', 'pausada');
          this.exigirControle(atual, admin);
          return { tipo: 'liberado', estado: atual.estado, responsavel: null, noHistoricoGeral: true };
        case 'solicitar_correcao': {
          if (atual.estado === 'em_revisao') throw new ConflictException('Já há um pedido de correção aguardando.');
          exigirEstado('finalizada');
          if (!motivo) throw new BadRequestException('Conte o motivo da correção.');
          if (!dto.placar) throw new BadRequestException('Informe o placar correto.');
          const proposto = placarDoDto({ ...dto.placar, finalizada: true });
          if (!tipoDaAlteracao(atual.placar, proposto)) throw new BadRequestException('O placar informado é igual ao atual.');
          return {
            tipo: 'correcao_solicitada',
            estado: 'em_revisao',
            correcao: { placar: proposto, motivo, por: admin.nome.slice(0, 150), em: new Date().toISOString() },
            motivo,
            noHistoricoGeral: true,
          };
        }
        case 'aprovar_correcao': {
          exigirAdministrador();
          exigirEstado('em_revisao');
          const pedido = atual.registro?.correcao as unknown as CorrecaoPendente | null;
          if (!pedido) throw new ConflictException('Este pedido de correção não existe mais.');
          return { tipo: 'correcao_aprovada', estado: 'finalizada', placar: pedido.placar, correcao: null, motivo: pedido.motivo, noHistoricoGeral: true };
        }
        case 'recusar_correcao':
          exigirAdministrador();
          exigirEstado('em_revisao');
          return { tipo: 'correcao_recusada', estado: 'finalizada', correcao: null, motivo, noHistoricoGeral: true };
      }
    }, dto.acao !== 'assumir');
  }

  /** Mantém o controle com quem está com a partida aberta. Não muda versão nem o que o público vê. */
  async sinal(categoriaId: string, partidaId: string, admin: AuthenticatedAdmin): Promise<{ responsavel: boolean }> {
    if (!partidaIdValido(partidaId)) throw new NotFoundException('Partida não encontrada nesta chave.');
    await this.categoria(categoriaId, admin);
    // SQL direto para não mexer em updated_at (a hora da última mudança do placar).
    const linhas = await this.prisma.$executeRaw`
      UPDATE partidas_placar p JOIN chaveamentos c ON c.id = p.chaveamento_id
      SET p.responsavel_visto_em = ${new Date()}
      WHERE c.categoria_id = ${categoriaId} AND p.partida_id = ${partidaId} AND p.responsavel_id = ${admin.id}`;
    return { responsavel: linhas > 0 };
  }

  /** Partida em andamento ou pausada de outra pessoa: é preciso assumir o controle antes. */
  private exigirControle(atual: SituacaoDaPartida, admin: AuthenticatedAdmin) {
    if (atual.estado !== 'em_andamento' && atual.estado !== 'pausada') return;
    const r = atual.registro;
    if (r?.responsavelId && r.responsavelId !== admin.id) {
      throw new ConflictException(`${r.responsavelNome ?? 'Outra pessoa'} está controlando esta partida. Assuma o controle para mexer.`);
    }
  }

  /**
   * Toda mudança de partida passa por aqui, numa transação com a categoria travada: confere a versão que a pessoa viu,
   * deixa `decidir` aplicar as regras sobre o que está valendo e grava junto o bloco `placares` (que a chave e os
   * Resultados usam), o registro da partida e uma linha no histórico. O mesmo `operacaoId` nunca grava duas vezes.
   */
  private async operar(
    categoriaId: string,
    partidaId: string,
    admin: AuthenticatedAdmin,
    versaoEsperada: number | null | undefined,
    operacaoId: string | undefined,
    decidir: (atual: SituacaoDaPartida) => Mudanca | null,
    /** Falso só para assumir o controle: não mexe no placar, e um ponto marcado segundos antes não pode impedir. */
    travarPelaVersao = true,
  ) {
    if (!partidaIdValido(partidaId)) throw new NotFoundException('Partida não encontrada nesta chave.');
    const categoria = await this.categoria(categoriaId, admin);
    const { resposta, operacao } = await this.transacao(async (tx) => {
      const row = await this.travar(tx, categoriaId);
      const estrutura = estruturaDe(row);
      if (!estrutura) throw new BadRequestException('Faça o sorteio antes de lançar placares.');
      const nada = { resposta: this.mapear(categoria, row), operacao: null };
      if (operacaoId && (await tx.placarAlteracao.findUnique({ where: { operacaoId }, select: { id: true } }))) return nada;

      const placares = placaresDe(row);
      const antes: Placar | null = placares[partidaId] ?? null;
      const registro = row.partidas.find((p) => p.partidaId === partidaId);
      if (travarPelaVersao) {
        conferirVersao(partidaId, versaoEsperada, {
          versao: registro?.versao ?? 0,
          placar: antes,
          por: registro?.atualizadoPor ?? null,
          em: registro && !registro.semHorario && registro.versao > 0 ? registro.updatedAt : null,
        });
      }

      const estadoAntes = estadoAtual(registro?.estado, antes);
      const mudanca = decidir({ estado: estadoAntes, placar: antes, registro });
      if (!mudanca) return nada;

      const partida = partidasDaChave(montarChave(estrutura, placares, this.nomes(row))).find((p) => p.id === partidaId);
      const rotulo = partida?.rotulo ?? partidaId;
      const depois = mudanca.placar === undefined ? antes : mudanca.placar;
      const mudouPlacar = tipoDaAlteracao(antes, depois) !== null;
      // O placar pedido numa correção também precisa ser válido, para a aprovação não falhar depois.
      const conferir = mudanca.correcao ? mudanca.correcao.placar : mudouPlacar ? depois : undefined;
      if (conferir !== undefined) {
        const erros = validarPlacar(estrutura, placares, this.nomes(row), partidaId, conferir);
        if (erros.length) throw new BadRequestException(erros);
      }
      if (mudouPlacar) {
        const novos = { ...placares };
        if (depois) novos[partidaId] = depois;
        else delete novos[partidaId];
        await tx.chaveamento.update({ where: { id: row.id }, data: { placares: novos as unknown as Prisma.InputJsonValue } });
      }

      const versao = (registro?.versao ?? 0) + 1;
      const agora = new Date();
      const final = placarFinal(depois);
      const jaEraFinal = placarFinal(antes);
      // A hora de finalização é a da primeira vez que a partida foi finalizada: corrigir não muda quando ela acabou.
      // Placar antigo (sem hora conhecida) continua sem hora; parcial e apagar não têm hora de finalização.
      const semHorario = final && jaEraFinal && (!registro || registro.semHorario);
      const finalizadaEm = !final ? null : jaEraFinal ? (registro?.finalizadaEm ?? null) : agora;
      const responsavel =
        mudanca.responsavel === undefined
          ? {}
          : mudanca.responsavel === null
            ? { responsavelId: null, responsavelNome: null, responsavelDesde: null, responsavelVistoEm: null }
            : {
                responsavelId: admin.id,
                responsavelNome: admin.nome.slice(0, 150),
                responsavelDesde: registro?.responsavelId === admin.id ? (registro.responsavelDesde ?? agora) : agora,
                responsavelVistoEm: agora,
              };
      const dados = {
        estado: mudanca.estado,
        placar: (depois as unknown as Prisma.InputJsonValue) ?? Prisma.JsonNull,
        versao,
        iniciadaEm: !depois ? null : mudanca.tipo === 'iniciado' ? agora : (registro?.iniciadaEm ?? null),
        finalizadaEm,
        semHorario,
        atualizadoPorId: admin.id,
        atualizadoPor: admin.nome.slice(0, 150),
        ...responsavel,
        ...(mudanca.correcao === undefined
          ? {}
          : { correcao: (mudanca.correcao as unknown as Prisma.InputJsonValue) ?? Prisma.JsonNull }),
      };
      await tx.partidaPlacar.upsert({
        where: { chaveamentoId_partidaId: { chaveamentoId: row.id, partidaId } },
        create: { chaveamentoId: row.id, partidaId, ...dados },
        update: dados,
      });
      // Uma linha por operação, inclusive cada ponto: nenhum valor intermediário se perde.
      const valorDepois = mudanca.correcao ? mudanca.correcao.placar : depois;
      await tx.placarAlteracao.create({
        data: {
          categoriaId: categoria.id,
          chaveamentoId: row.id,
          partidaId,
          partidaRotulo: rotulo.slice(0, 120),
          tipo: mudanca.tipo,
          antes: (antes as unknown as Prisma.InputJsonValue) ?? Prisma.JsonNull,
          depois: (valorDepois as unknown as Prisma.InputJsonValue) ?? Prisma.JsonNull,
          versao,
          adminId: admin.id,
          adminNome: admin.nome.slice(0, 150),
          origem: 'painel',
          operacaoId: operacaoId ?? null,
          estadoAntes,
          estadoDepois: mudanca.estado,
          motivo: mudanca.motivo ?? null,
        },
      });

      const atualizado = await this.recarregar(tx, row.id);
      if (mudouPlacar) await this.sincronizarResultado(tx, categoria, atualizado, admin);
      return {
        resposta: this.mapear(categoria, atualizado),
        operacao: mudanca.noHistoricoGeral
          ? { tipo: mudanca.tipo, motivo: mudanca.motivo ?? null, rotulo, antes, depois: valorDepois }
          : null,
      };
    });
    this.aoVivo.invalidar(categoria.modalidade.evento.slug);
    if (operacao) {
      const comPlacar = ['lancado', 'finalizado', 'corrigido', 'apagado', 'correcao_solicitada', 'correcao_aprovada'];
      const oQue = comPlacar.includes(operacao.tipo)
        ? `${ROTULO_ALTERACAO_PLACAR[operacao.tipo]}, ${textoDoPlacar(operacao.antes)} → ${textoDoPlacar(operacao.depois)}`
        : ROTULO_ALTERACAO_PLACAR[operacao.tipo];
      await this.historico.registrar(admin, {
        tipo: `placar_${operacao.tipo}`,
        alvo: 'categoria',
        alvoId: categoriaId,
        descricao: `${categoria.modalidade.nome} · ${categoria.nome} · ${operacao.rotulo}: ${oQue}${operacao.motivo ? ` (${operacao.motivo})` : ''}.`.slice(0, 500),
      });
    }
    return resposta;
  }

  /**
   * Histórico do placar da categoria, do mais novo ao mais antigo. Inclui o de partidas apagadas ou de sorteios
   * refeitos: nada aqui é apagado. Só administração e o gestor da modalidade chegam aqui (a rota e `categoria`).
   */
  async historicoPlacar(categoriaId: string, admin: AuthenticatedAdmin): Promise<AlteracaoPlacar[]> {
    const categoria = await this.categoria(categoriaId, admin);
    const linhas = await this.prisma.placarAlteracao.findMany({
      where: { categoriaId: categoria.id },
      orderBy: [{ createdAt: 'desc' }, { versao: 'desc' }],
      take: 2000,
    });
    // Linhas importadas guardaram só o id da partida: o nome vem da chave atual, quando a partida ainda existe.
    const ch = await this.prisma.chaveamento.findUnique({ where: { categoriaId }, include: INCLUIR });
    const estrutura = ch ? estruturaDe(ch) : null;
    const rotulos = new Map(
      ch && estrutura ? partidasDaChave(montarChave(estrutura, placaresDe(ch), this.nomes(ch))).map((p) => [p.id, p.rotulo]) : [],
    );
    return linhas.map((l) => ({
      id: l.id,
      partidaId: l.partidaId,
      partidaRotulo: l.partidaRotulo === l.partidaId ? (rotulos.get(l.partidaId) ?? l.partidaId) : l.partidaRotulo,
      tipo: l.tipo as TipoAlteracaoPlacar,
      antes: (l.antes as Placar | null) ?? null,
      depois: (l.depois as Placar | null) ?? null,
      versao: l.versao,
      adminNome: l.adminNome,
      origem: l.origem,
      em: l.createdAt.toISOString(),
      estadoAntes: (l.estadoAntes as EstadoPartida | null) ?? null,
      estadoDepois: (l.estadoDepois as EstadoPartida | null) ?? null,
      motivo: l.motivo ?? null,
    }));
  }

  // ---------- hora e quadra ----------

  /** Define (ou, com tudo vazio, tira) a hora e a quadra de uma partida. Vale também depois do primeiro placar. */
  async salvarAgenda(categoriaId: string, partidaId: string, dto: AgendaPartidaDto, admin: AuthenticatedAdmin) {
    if (!partidaIdValido(partidaId)) throw new NotFoundException('Partida não encontrada nesta chave.');
    const categoria = await this.categoria(categoriaId, admin);
    const resposta = await this.transacao(async (tx) => {
      const row = await this.travar(tx, categoriaId);
      const estrutura = estruturaDe(row);
      const bateria = provaDe(row)?.fases.flat().find((b) => b.id === partidaId);
      if (!estrutura && !bateria) throw new BadRequestException('Faça o sorteio antes de marcar hora e lugar.');
      const partida = bateria
        ? { situacao: 'pronta' as const }
        : partidasDaChave(montarChave(estrutura!, placaresDe(row), this.nomes(row))).find((p) => p.id === partidaId);
      if (!partida) throw new NotFoundException('Partida não encontrada nesta chave.');
      if (partida.situacao === 'folga') throw new BadRequestException('Essa partida é uma folga: não tem hora nem lugar.');
      const horario = textoAgenda(dto.horario, MAX_HORARIO_PARTIDA);
      const quadra = textoAgenda(dto.quadra, MAX_QUADRA_PARTIDA);
      const agenda = { ...agendaDe(row) };
      if (horario || quadra) agenda[partidaId] = { horario, quadra };
      else delete agenda[partidaId];
      await tx.chaveamento.update({
        where: { id: row.id },
        data: { agenda: Object.keys(agenda).length ? (agenda as unknown as Prisma.InputJsonValue) : Prisma.JsonNull },
      });
      return this.mapear(categoria, await this.recarregar(tx, row.id));
    });
    this.aoVivo.invalidar(categoria.modalidade.evento.slug);
    return resposta;
  }

  // ---------- desistência ----------

  async substituir(categoriaId: string, dto: SubstituirParticipanteDto, admin: AuthenticatedAdmin) {
    const categoria = await this.categoria(categoriaId, admin);
    const { resposta, sai, entra } = await this.transacao(async (tx) => {
      const row = await this.travar(tx, categoriaId);
      const estrutura = estruturaDe(row);
      const prova = provaDe(row);
      if (!estrutura && !prova) throw new BadRequestException('Ainda não há sorteio: basta tirar o participante da lista.');
      const sai = row.participantes.find((p) => p.id === dto.saiId);
      const entra = row.participantes.find((p) => p.id === dto.entraId);
      if (!sai || !entra) throw new NotFoundException('Participante não encontrado nesta chave.');
      const naChave = naDisputa(row);
      if (!naChave.includes(sai.id)) throw new BadRequestException(`${sai.nome} não está na chave.`);
      if (naChave.includes(entra.id) || entra.situacao === SituacaoParticipanteChave.DESISTENTE) {
        throw new BadRequestException(`${entra.nome} não pode entrar: já está na chave ou desistiu.`);
      }
      if (entra.inscricao && !presente(entra.inscricao)) {
        throw new BadRequestException(`${entra.nome} não está com o check-in feito.`);
      }
      if (prova?.fases.some((f) => f.some((b) => b.participantes.includes(sai.id) && (b.estado !== 'programada' || b.marcas[sai.id])))) {
        throw new ConflictException(`${sai.nome} já competiu: a substituição só vale antes da primeira bateria.`);
      }
      const jogou = estrutura ? partidasDoParticipante(montarChave(estrutura, placaresDe(row), this.nomes(row)), sai.id).filter((p) => p.placar) : [];
      if (jogou.length) {
        throw new ConflictException(
          `${sai.nome} já jogou (${jogou.map((p) => p.rotulo).join(', ')}): a substituição só vale antes da primeira partida dele.`,
        );
      }
      if (estrutura) {
        await tx.chaveamento.update({
          where: { id: row.id },
          data: { estrutura: substituirNaEstrutura(estrutura, sai.id, entra.id) as unknown as Prisma.InputJsonValue },
        });
      } else {
        await this.gravarProva(tx, row.id, substituirNaProva(prova!, sai.id, entra.id));
      }
      await tx.participanteChave.update({
        where: { id: sai.id },
        data: { situacao: SituacaoParticipanteChave.DESISTENTE, substitutoId: entra.id, cabecaDeChave: false },
      });
      await tx.participanteChave.update({
        where: { id: entra.id },
        data: { situacao: SituacaoParticipanteChave.NO_SORTEIO },
      });
      const atualizado = await this.recarregar(tx, row.id);
      await this.sincronizarResultado(tx, categoria, atualizado, admin);
      return { resposta: this.mapear(categoria, atualizado), sai: sai.nome, entra: entra.nome };
    });
    this.aoVivo.invalidar(categoria.modalidade.evento.slug);
    await this.historico.registrar(admin, {
      tipo: 'participante_substituido',
      alvo: 'categoria',
      alvoId: categoriaId,
      descricao: `${categoria.modalidade.nome} · ${categoria.nome}: ${entra} entrou no lugar de ${sai} (desistência).`,
    });
    return resposta;
  }

  // ---------- ligação com os resultados ----------

  /**
   * Leva a chave para os resultados da categoria: grupos e mata-mata sempre; a classificação final só quando a chave tem
   * campeão (antes disso, a lançada à mão fica). Não publica nada: publicar continua na tela de resultados.
   */
  private async sincronizarResultado(tx: Tx, categoria: CategoriaRow, row: ChaveamentoRow, admin: AuthenticatedAdmin) {
    const prova = provaDe(row);
    if (prova) return this.sincronizarResultadoDaProva(tx, categoria, row, prova, admin);
    const estrutura = estruturaDe(row);
    if (!estrutura) return;
    const r = resultadoDaChave(estrutura, placaresDe(row), this.nomes(row), contextoDosJogos(categoria, row));
    const jogos = {
      grupos: (r.grupos as unknown as Prisma.InputJsonValue) ?? Prisma.JsonNull,
      mataMata: (r.mataMata as unknown as Prisma.InputJsonValue) ?? Prisma.JsonNull,
      atualizadoPorId: admin.id,
    };
    // Liga cada colocado à inscrição (histórico do atleta): o participante da chave já sabe a dele.
    const ligada = r.classificacao
      ? await ligarClassificacao(tx, categoria.id, r.classificacao, preferidosDaChave(estrutura, row.participantes))
      : null;
    const classificacao = ligada ? { classificacao: ligada as unknown as Prisma.InputJsonValue } : {};
    await tx.resultado.upsert({
      where: { categoriaId: categoria.id },
      create: { categoriaId: categoria.id, classificacao: [], ...jogos, ...classificacao, publicado: false },
      update: { ...jogos, ...classificacao },
    });
  }

  /** A classificação da prova vai para os resultados (rascunho) quando a última bateria termina. */
  private async sincronizarResultadoDaProva(tx: Tx, categoria: CategoriaRow, row: ChaveamentoRow, prova: Prova, admin: AuthenticatedAdmin) {
    const unicos = nomesUnicos(participantesDaProva(prova), this.nomes(row));
    const linhas = classificacaoDaProva(prova, unicos);
    if (!linhas) return;
    const inscricaoDe = new Map(row.participantes.map((p) => [p.id, p.inscricaoId]));
    const preferidos = new Map<string, string>();
    for (const l of linhas) {
      const inscricaoId = inscricaoDe.get(l.participanteId);
      if (inscricaoId) preferidos.set(chaveNome(l.nome), inscricaoId);
    }
    const ligada = await ligarClassificacao(tx, categoria.id, linhas.map((l) => ({ posicao: l.posicao, nome: l.nome })), preferidos);
    const classificacao = ligada as unknown as Prisma.InputJsonValue;
    await tx.resultado.upsert({
      where: { categoriaId: categoria.id },
      create: { categoriaId: categoria.id, classificacao, publicado: false, atualizadoPorId: admin.id },
      update: { classificacao, atualizadoPorId: admin.id },
    });
  }

  // ---------- provas em baterias ----------

  /** Sorteia as baterias (no lugar da chave). Pode refazer enquanto nenhuma bateria tiver resultado. */
  async montarProva(categoriaId: string, dto: RegrasProvaDto, admin: AuthenticatedAdmin) {
    const categoria = await this.categoria(categoriaId, admin);
    const regras = { tipo: dto.tipo, porBateria: dto.porBateria, avancam: dto.avancam, ondas: dto.ondas, casas: dto.casas };
    const erros = validarRegrasProva(regras);
    if (erros.length) throw new BadRequestException(erros);
    const resposta = await this.transacao(async (tx) => {
      const row = await this.travar(tx, categoriaId);
      if (comecou(row)) throw new ConflictException('A disputa já começou: não dá mais para sortear de novo.');
      const noSorteio = row.participantes.filter((p) => p.situacao === SituacaoParticipanteChave.NO_SORTEIO);
      if (noSorteio.length < 2) throw new BadRequestException('A prova precisa de pelo menos 2 participantes.');
      await this.gravarProva(tx, row.id, montarProva(noSorteio.map((p) => p.id), regras));
      await tx.chaveamento.update({
        where: { id: row.id },
        data: { estrutura: Prisma.JsonNull, agenda: Prisma.JsonNull, grupos: null, classificados: null, sorteadoEm: new Date(), sorteios: { increment: 1 } },
      });
      await tx.partidaPlacar.deleteMany({ where: { chaveamentoId: row.id } });
      return this.mapear(categoria, await this.recarregar(tx, row.id));
    });
    this.aoVivo.invalidar(categoria.modalidade.evento.slug);
    await this.historico.registrar(admin, {
      tipo: 'prova_montada',
      alvo: 'categoria',
      alvoId: categoriaId,
      descricao: `${categoria.modalidade.nome} · ${categoria.nome}: baterias sorteadas (${textoDaProva(regras)}).`.slice(0, 500),
    });
    return resposta;
  }

  /** Marcas de uma bateria: parcial (em andamento) ou finalizada, que monta a fase seguinte. */
  async salvarBateria(categoriaId: string, bateriaId: string, dto: SalvarBateriaDto, admin: AuthenticatedAdmin) {
    if (!BATERIA_ID.test(bateriaId)) throw new NotFoundException('Bateria não encontrada.');
    const categoria = await this.categoria(categoriaId, admin);
    const { resposta, descricao } = await this.transacao(async (tx) => {
      const row = await this.travar(tx, categoriaId);
      const prova = provaDe(row);
      const fase = prova ? prova.fases.findIndex((f) => f.some((b) => b.id === bateriaId)) : -1;
      const bateria = prova?.fases[fase]?.find((b) => b.id === bateriaId);
      if (!prova || !bateria) throw new NotFoundException('Bateria não encontrada.');
      if (bateria.versao !== dto.versao) {
        throw new ConflictException(`${bateria.atualizadoPor ?? 'Outra pessoa'} salvou esta bateria antes. Confira o que está na tela e salve de novo.`);
      }
      if (bateria.estado === 'finalizada' && admin.role !== AdminRole.ADMIN) {
        throw new ForbiddenException('Bateria finalizada: só a Administração corrige.');
      }
      const nomes = this.nomes(row);
      const marcas: Record<string, Marca> = {};
      for (const m of dto.marcas) {
        if (m.fora) marcas[m.participanteId] = { fora: m.fora };
        else if (prova.regras.tipo === 'tempo' && m.tempo != null) marcas[m.participanteId] = { tempo: m.tempo };
        else if (prova.regras.tipo === 'notas' && m.ondas?.length) marcas[m.participanteId] = { ondas: m.ondas };
      }
      const erros = validarMarcas(prova, bateria, marcas, dto.finalizar, nomes);
      if (erros.length) throw new BadRequestException(erros);
      let nova: Prova;
      try {
        nova = salvarBateria(prova, bateriaId, marcas, dto.finalizar);
      } catch (e) {
        throw new ConflictException((e as Error).message);
      }
      const salva = nova.fases[fase].find((b) => b.id === bateriaId)!;
      salva.atualizadoPor = admin.nome.slice(0, 150);
      await this.gravarProva(tx, row.id, nova);
      // A hora do chaveamento é o que o placar ao vivo usa para saber que mudou.
      await tx.chaveamento.update({ where: { id: row.id }, data: { updatedAt: new Date() } });
      const atualizado = await this.recarregar(tx, row.id);
      await this.sincronizarResultado(tx, categoria, atualizado, admin);
      const resumo = tabelaDaBateria(nova, salva, nomes)
        .filter((l) => l.marca)
        .map((l) => `${l.nome} ${l.marca}`)
        .join('; ');
      const rotulo = rotuloDaBateria(nova, fase, nova.fases[fase].indexOf(salva) + 1);
      return {
        resposta: this.mapear(categoria, atualizado),
        descricao: `${categoria.modalidade.nome} · ${categoria.nome} · ${rotulo}${dto.finalizar ? ' finalizada' : ''}: ${resumo || 'sem marcas'}.`,
      };
    });
    this.aoVivo.invalidar(categoria.modalidade.evento.slug);
    await this.historico.registrar(admin, { tipo: 'prova_bateria', alvo: 'categoria', alvoId: categoriaId, descricao: descricao.slice(0, 500) });
    return resposta;
  }

  private async gravarProva(tx: Tx, chaveamentoId: string, prova: Prova) {
    const dados = prova as unknown as Prisma.InputJsonValue;
    await tx.prova.upsert({ where: { chaveamentoId }, create: { chaveamentoId, dados }, update: { dados } });
  }

  // ---------- apoio ----------

  /**
   * Transação de escrita no chaveamento. READ COMMITTED de propósito: depois que `travar` pega a trava da categoria
   * (SELECT ... FOR UPDATE), as leituras seguintes precisam ver o que outra pessoa acabou de gravar. No REPEATABLE
   * READ padrão do MySQL, a foto da transação pode ser tirada antes da trava, e aí a segunda gravação leria o placar
   * e a versão antigos (e sobrescreveria a primeira sem saber).
   */
  private transacao<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(fn, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  private async categoria(categoriaId: string, admin: AuthenticatedAdmin): Promise<CategoriaRow> {
    const categoria = await this.prisma.categoria.findUnique({ where: { id: categoriaId }, select: CATEGORIA });
    // Fora do alcance do gestor responde como inexistente.
    if (!categoria || (admin.role !== AdminRole.ADMIN && categoria.modalidade.coordenadorId !== admin.id)) {
      throw new NotFoundException('Categoria não encontrada.');
    }
    return categoria;
  }

  private async donoDoParticipante(participanteId: string) {
    const p = await this.prisma.participanteChave.findUnique({
      where: { id: participanteId },
      select: { chaveamento: { select: { categoriaId: true } } },
    });
    if (!p) throw new NotFoundException('Participante não encontrado.');
    return { categoriaId: p.chaveamento.categoriaId };
  }

  private checkins(db: Tx | PrismaService, categoriaId: string) {
    return db.inscricao.findMany({
      where: { categoriaId, status: InscricaoStatus.CONFIRMADA, presencaDia: PresencaStatus.PRESENTE },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        nomeEquipe: true,
        integrantes: { orderBy: { ordem: 'asc' }, select: { nomeCompleto: true } },
      },
    });
  }

  /** Alguém fez check-in e ainda não está na lista, ou desfez e ainda está esperando o sorteio. */
  private precisaSincronizar(row: ChaveamentoRow, checkins: { id: string }[]): boolean {
    const conhecidos = new Set(row.participantes.map((p) => p.inscricaoId).filter(Boolean));
    if (checkins.some((c) => !conhecidos.has(c.id))) return true;
    const naChave = new Set(naDisputa(row));
    return row.participantes.some(
      (p) => p.inscricaoId && !presente(p.inscricao) && !naChave.has(p.id) && p.situacao !== SituacaoParticipanteChave.DESISTENTE,
    );
  }

  /**
   * Cria o chaveamento se preciso, trava a linha até o fim da transação e põe a lista em dia com o check-in: quem
   * chegou entra no sorteio (ou na espera, se o sorteio já foi feito); quem teve o check-in desfeito e não está na
   * chave sai da lista.
   */
  private async travar(tx: Tx, categoriaId: string): Promise<ChaveamentoRow> {
    await tx.chaveamento.upsert({ where: { categoriaId }, create: { categoriaId, placares: {} }, update: {} });
    await tx.$queryRaw`SELECT id FROM chaveamentos WHERE categoria_id = ${categoriaId} FOR UPDATE`;
    const row = await tx.chaveamento.findUniqueOrThrow({
      where: { categoriaId },
      include: INCLUIR,
    });
    const checkins = await this.checkins(tx, categoriaId);
    if (!this.precisaSincronizar(row, checkins)) return row;

    const conhecidos = new Set(row.participantes.map((p) => p.inscricaoId).filter(Boolean));
    const novos = checkins.filter((c) => !conhecidos.has(c.id));
    if (novos.length) {
      await tx.participanteChave.createMany({
        data: novos.map((c) => ({
          chaveamentoId: row.id,
          inscricaoId: c.id,
          nome: nomeDaInscricao(c),
          situacao: row.sorteadoEm ? SituacaoParticipanteChave.ESPERA : SituacaoParticipanteChave.NO_SORTEIO,
        })),
        skipDuplicates: true,
      });
    }
    const naChave = new Set(naDisputa(row));
    const sairam = row.participantes.filter(
      (p) => p.inscricaoId && !presente(p.inscricao) && !naChave.has(p.id) && p.situacao !== SituacaoParticipanteChave.DESISTENTE,
    );
    if (sairam.length) await tx.participanteChave.deleteMany({ where: { id: { in: sairam.map((p) => p.id) } } });
    return this.recarregar(tx, row.id);
  }

  private recarregar(tx: Tx, id: string): Promise<ChaveamentoRow> {
    return tx.chaveamento.findUniqueOrThrow({ where: { id }, include: INCLUIR });
  }

  private nomes(row: ChaveamentoRow): Record<string, string> {
    return Object.fromEntries(row.participantes.map((p) => [p.id, p.nome]));
  }

  private mapear(categoria: CategoriaRow, row: ChaveamentoRow): ChaveamentoAdmin {
    const estrutura = estruturaDe(row);
    const placares = placaresDe(row);
    const naChave = new Set(naDisputa(row));
    const prova = provaDe(row);
    const nomes = this.nomes(row);
    const ordem: Record<SituacaoParticipanteChave, number> = { NO_SORTEIO: 0, ESPERA: 1, DESISTENTE: 2 };
    const participantes = [...row.participantes]
      .sort((x, y) => ordem[x.situacao] - ordem[y.situacao] || x.nome.localeCompare(y.nome, 'pt-BR'))
      .map((p) => ({
        id: p.id,
        nome: p.nome,
        inscricaoId: p.inscricaoId,
        protocolo: p.inscricao?.protocolo ?? null,
        cabecaDeChave: p.cabecaDeChave,
        situacao: p.situacao,
        naChave: naChave.has(p.id),
        semCheckin: !!p.inscricaoId && !presente(p.inscricao),
        substituto: p.substitutoId ? (nomes[p.substitutoId] ?? null) : null,
      }));
    return {
      categoriaId: categoria.id,
      categoria: categoria.nome,
      modalidade: categoria.modalidade.nome,
      modalidadeSlug: categoria.modalidade.slug,
      eventoSlug: categoria.modalidade.evento.slug,
      formato: row.formato,
      grupos: row.grupos,
      classificados: row.classificados,
      sorteadoEm: row.sorteadoEm?.toISOString() ?? null,
      sorteios: row.sorteios,
      estrutura,
      prova,
      placares,
      agenda: agendaDe(row),
      registros: registrosDe(row.partidas),
      participantes,
      travado: comecou(row),
      pendencias: estrutura || prova
        ? {
            entram: participantes.filter((p) => p.situacao === 'NO_SORTEIO' && !p.naChave).length,
            saem: participantes.filter((p) => p.naChave && p.situacao !== 'NO_SORTEIO').length,
          }
        : { entram: 0, saem: 0 },
      atualizadoEm: row.updatedAt.toISOString(),
    };
  }
}

const FUSO = 'America/Sao_Paulo';

/** Dia, hora e local dos jogos nos resultados: o início da categoria, senão o dia da prova da modalidade. */
export function contextoDosJogos(
  categoria: { dataHoraInicio: Date | null; modalidade: { local: string; dataProva: Date | null } },
  row: { sorteadoEm: Date | null },
): ContextoResultado {
  const local = categoria.modalidade.local;
  if (categoria.dataHoraInicio) {
    const dia = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(categoria.dataHoraInicio);
    const [h, m] = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit', hour12: false })
      .format(categoria.dataHoraInicio)
      .split(':');
    return { dataISO: dia, horario: `${Number(h)}h${m === '00' ? '' : m}`, local };
  }
  const base = categoria.modalidade.dataProva ?? row.sorteadoEm ?? new Date();
  const dataISO = categoria.modalidade.dataProva
    ? base.toISOString().slice(0, 10)
    : new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(base);
  return { dataISO, horario: 'A definir', local };
}

/** Placar do pedido: com placar do desempate, o vencedor do desempate sai dele. */
function placarDoDto(dto: PlacarDto): Placar {
  const finalizada = dto.finalizada ?? true;
  if (dto.sets || dto.atual) {
    const sets = (dto.sets ?? []).map((s) => ({ a: s.a, b: s.b }));
    return { a: dto.a, b: dto.b, desempate: null, penaltis: null, finalizada, sets, atual: dto.atual ? { a: dto.atual.a, b: dto.atual.b } : null };
  }
  if (dto.desempateA != null && dto.desempateB != null) {
    return {
      a: dto.a,
      b: dto.b,
      desempate: dto.desempateA === dto.desempateB ? null : dto.desempateA > dto.desempateB ? 'a' : 'b',
      penaltis: { a: dto.desempateA, b: dto.desempateB },
      finalizada,
    };
  }
  return { a: dto.a, b: dto.b, desempate: dto.desempate ?? null, penaltis: null, finalizada };
}

function rotuloFormato(e: EstruturaChave): string {
  if (e.formato === 'MATA_MATA') return 'mata-mata';
  if (e.formato === 'TODOS_CONTRA_TODOS') return 'todos contra todos';
  return `${e.grupos.length} grupos + mata-mata`;
}
