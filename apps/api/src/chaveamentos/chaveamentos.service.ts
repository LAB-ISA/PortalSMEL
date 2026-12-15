import {
  BadRequestException,
  ConflictException,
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
  textoAgenda,
  placarFinal,
  textoDoPlacar,
  tipoDaAlteracao,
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
import { conferirVersao, PARTIDA_REGISTRO, registrosDe } from './placar-registro';
import {
  AgendaPartidaDto,
  AtualizarParticipanteChaveDto,
  NovoParticipanteChaveDto,
  partidaIdValido,
  PlacarDto,
  SortearChaveamentoDto,
  SubstituirParticipanteDto,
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
const INCLUIR = { participantes: { select: PARTICIPANTE }, partidas: { select: PARTIDA_REGISTRO } } as const;

type CategoriaRow = Prisma.CategoriaGetPayload<{ select: typeof CATEGORIA }>;
type ChaveamentoRow = Prisma.ChaveamentoGetPayload<{ include: typeof INCLUIR }>;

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
      return {
        categoriaId: c.id,
        categoria: c.nome,
        modalidade: c.modalidade.nome,
        modalidadeSlug: c.modalidade.slug,
        presentes: porCategoria.get(c.id) ?? 0,
        situacao,
        formato: estrutura ? estrutura.formato : null,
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
      const travado = Object.keys(placaresDe(row)).length > 0;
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
      const estrutura = estruturaDe(row);
      if (estrutura && participantesDaEstrutura(estrutura).includes(p.id)) {
        throw new BadRequestException('Este participante está na chave. Substitua-o ou refaça o sorteio antes.');
      }
      if (p.situacao === SituacaoParticipanteChave.DESISTENTE) {
        throw new BadRequestException('Desistentes ficam no registro da chave.');
      }
      await tx.participanteChave.delete({ where: { id: p.id } });
      return this.mapear(categoria, await this.recarregar(tx, row.id));
    });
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
      if (Object.keys(placaresDe(row)).length) {
        throw new ConflictException('A chave já tem placar e está travada: o sorteio não pode mais ser refeito.');
      }
      const noSorteio = row.participantes.filter((p) => p.situacao === SituacaoParticipanteChave.NO_SORTEIO);
      const erros = validarConfigSorteio(noSorteio.length, config);
      if (erros.length) throw new BadRequestException(erros);

      const estrutura = sortear(noSorteio.map((p) => ({ id: p.id, cabecaDeChave: p.cabecaDeChave })), config);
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

  // ---------- placares ----------

  /**
   * Lança, corrige ou (com `dto` null) apaga o placar de uma partida. Grava na mesma transação: o bloco `placares`
   * (que a chave e os Resultados usam), o registro da partida (versão, estado, hora de finalização) e uma linha no
   * histórico com o valor de antes e o novo. Com `versaoEsperada` diferente da atual, recusa (outro mesário mexeu).
   * Placar com `finalizada: false` é o parcial da partida em andamento: não avança na chave nem vai para os
   * Resultados, e os parciais seguidos da mesma pessoa ficam numa linha só do histórico.
   */
  async salvarPlacar(
    categoriaId: string,
    partidaId: string,
    dto: PlacarDto | null,
    admin: AuthenticatedAdmin,
    versaoEsperada?: number | null,
  ) {
    if (!partidaIdValido(partidaId)) throw new NotFoundException('Partida não encontrada nesta chave.');
    const categoria = await this.categoria(categoriaId, admin);
    const { resposta, operacao } = await this.transacao(async (tx) => {
      const row = await this.travar(tx, categoriaId);
      const estrutura = estruturaDe(row);
      if (!estrutura) throw new BadRequestException('Faça o sorteio antes de lançar placares.');
      const placares = placaresDe(row);
      const antes: Placar | null = placares[partidaId] ?? null;
      const registro = row.partidas.find((p) => p.partidaId === partidaId);
      conferirVersao(partidaId, versaoEsperada, {
        versao: registro?.versao ?? 0,
        placar: antes,
        por: registro?.atualizadoPor ?? null,
        em: registro && !registro.semHorario && registro.versao > 0 ? registro.updatedAt : null,
      });

      const placar: Placar | null = dto ? placarDoDto(dto) : null;
      const erros = validarPlacar(estrutura, placares, this.nomes(row), partidaId, placar);
      if (erros.length) throw new BadRequestException(erros);
      const tipo = tipoDaAlteracao(antes, placar);
      // Mesmo placar de novo: nada muda, nada é registrado.
      if (!tipo) return { resposta: this.mapear(categoria, row), operacao: null };

      const rotulo = partidasDaChave(montarChave(estrutura, placares, this.nomes(row))).find((p) => p.id === partidaId)?.rotulo ?? partidaId;
      const novos = { ...placares };
      if (placar) novos[partidaId] = placar;
      else delete novos[partidaId];
      await tx.chaveamento.update({ where: { id: row.id }, data: { placares: novos as unknown as Prisma.InputJsonValue } });

      const versao = (registro?.versao ?? 0) + 1;
      const agora = new Date();
      const final = placarFinal(placar);
      const jaEraFinal = placarFinal(antes);
      // A hora de finalização é a da primeira vez que a partida foi finalizada: corrigir não muda quando ela acabou.
      // Placar antigo (sem hora conhecida) continua sem hora; parcial e apagar não têm hora de finalização.
      const semHorario = final && jaEraFinal && (!registro || registro.semHorario);
      const finalizadaEm = !final ? null : jaEraFinal ? (registro?.finalizadaEm ?? null) : agora;
      const dados = {
        estado: !placar ? 'programada' : final ? 'finalizada' : 'em_andamento',
        placar: (placar as unknown as Prisma.InputJsonValue) ?? Prisma.JsonNull,
        versao,
        finalizadaEm,
        semHorario,
        atualizadoPorId: admin.id,
        atualizadoPor: admin.nome.slice(0, 150),
      };
      await tx.partidaPlacar.upsert({
        where: { chaveamentoId_partidaId: { chaveamentoId: row.id, partidaId } },
        create: { chaveamentoId: row.id, partidaId, ...dados },
        update: dados,
      });
      // Parciais seguidos (botões − e +) da mesma pessoa: a última linha do histórico passa a mostrar o placar
      // mais novo, com o "antes" de quando a partida começou a ser marcada. Qualquer outra operação abre linha nova.
      const ultima =
        tipo === 'parcial'
          ? await tx.placarAlteracao.findFirst({
              where: { chaveamentoId: row.id, partidaId },
              orderBy: [{ createdAt: 'desc' }, { versao: 'desc' }],
              select: { id: true, tipo: true, adminId: true },
            })
          : null;
      const juntar = !!ultima && ultima.tipo === 'parcial' && ultima.adminId === admin.id;
      if (juntar) {
        await tx.placarAlteracao.update({
          where: { id: ultima.id },
          data: { depois: placar as unknown as Prisma.InputJsonValue, versao },
        });
      } else {
        await tx.placarAlteracao.create({
          data: {
            categoriaId: categoria.id,
            chaveamentoId: row.id,
            partidaId,
            partidaRotulo: rotulo.slice(0, 120),
            tipo,
            antes: (antes as unknown as Prisma.InputJsonValue) ?? Prisma.JsonNull,
            depois: (placar as unknown as Prisma.InputJsonValue) ?? Prisma.JsonNull,
            versao,
            adminId: admin.id,
            adminNome: admin.nome.slice(0, 150),
            origem: 'painel',
          },
        });
      }

      const atualizado = await this.recarregar(tx, row.id);
      await this.sincronizarResultado(tx, categoria, atualizado, admin);
      // No Histórico de ações, os parciais seguidos entram uma vez só (quando a partida começa a ser marcada).
      return { resposta: this.mapear(categoria, atualizado), operacao: juntar ? null : { tipo, rotulo, antes, placar } };
    });
    this.aoVivo.invalidar(categoria.modalidade.evento.slug);
    if (operacao) {
      await this.historico.registrar(admin, {
        tipo: `placar_${operacao.tipo}`,
        alvo: 'categoria',
        alvoId: categoriaId,
        descricao: `${categoria.modalidade.nome} · ${categoria.nome} · ${operacao.rotulo}: ${textoDoPlacar(operacao.antes)} → ${textoDoPlacar(operacao.placar)}.`.slice(0, 500),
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
      take: 500,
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
      if (!estrutura) throw new BadRequestException('Faça o sorteio antes de marcar hora e quadra.');
      const partida = partidasDaChave(montarChave(estrutura, placaresDe(row), this.nomes(row))).find((p) => p.id === partidaId);
      if (!partida) throw new NotFoundException('Partida não encontrada nesta chave.');
      if (partida.situacao === 'folga') throw new BadRequestException('Essa partida é uma folga: não tem hora nem quadra.');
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
      if (!estrutura) throw new BadRequestException('Ainda não há sorteio: basta tirar o participante da lista.');
      const sai = row.participantes.find((p) => p.id === dto.saiId);
      const entra = row.participantes.find((p) => p.id === dto.entraId);
      if (!sai || !entra) throw new NotFoundException('Participante não encontrado nesta chave.');
      const naChave = participantesDaEstrutura(estrutura);
      if (!naChave.includes(sai.id)) throw new BadRequestException(`${sai.nome} não está na chave.`);
      if (naChave.includes(entra.id) || entra.situacao === SituacaoParticipanteChave.DESISTENTE) {
        throw new BadRequestException(`${entra.nome} não pode entrar: já está na chave ou desistiu.`);
      }
      if (entra.inscricao && !presente(entra.inscricao)) {
        throw new BadRequestException(`${entra.nome} não está com o check-in feito.`);
      }
      const jogou = partidasDoParticipante(montarChave(estrutura, placaresDe(row), this.nomes(row)), sai.id).filter((p) => p.placar);
      if (jogou.length) {
        throw new ConflictException(
          `${sai.nome} já jogou (${jogou.map((p) => p.rotulo).join(', ')}): a substituição só vale antes da primeira partida dele.`,
        );
      }
      await tx.chaveamento.update({
        where: { id: row.id },
        data: { estrutura: substituirNaEstrutura(estrutura, sai.id, entra.id) as unknown as Prisma.InputJsonValue },
      });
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

  // ---------- apoio ----------

  /**
   * Transação de escrita no chaveamento. READ COMMITTED de propósito: depois que `travar` pega a trava da categoria
   * (SELECT ... FOR UPDATE), as leituras seguintes precisam ver o que outro mesário acabou de gravar. No REPEATABLE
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
    const estrutura = estruturaDe(row);
    const naChave = new Set(estrutura ? participantesDaEstrutura(estrutura) : []);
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
    const estrutura = estruturaDe(row);
    const naChave = new Set(estrutura ? participantesDaEstrutura(estrutura) : []);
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
    const naChave = new Set(estrutura ? participantesDaEstrutura(estrutura) : []);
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
      placares,
      agenda: agendaDe(row),
      registros: registrosDe(row.partidas),
      participantes,
      travado: Object.keys(placares).length > 0,
      pendencias: estrutura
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
