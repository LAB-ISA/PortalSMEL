import { participacao } from '../avaliacoes/avaliacoes.service';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InscricaoStatus, Prisma } from '@prisma/client';
import type {
  DocumentoExigido,
  InscricaoDetalhe,
  InscricaoResumo,
  IntegranteResumo,
  StatusInscricao,
} from '@festival-de-verao/shared-types';
import { STATUS_ATIVOS } from '../common/constants/inscricao-vagas.constants';
import { PrismaService } from '../prisma/prisma.service';
import {
  calcularStatus,
  documentosExigidos,
  prazoAposMudanca,
  type DocumentoDaPessoa,
  type TipoExigido,
} from './inscricao-regras';

type Tx = Prisma.TransactionClient | PrismaService;

/** Tudo o que as telas e as regras precisam de uma inscrição. */
export const INCLUIR_INSCRICAO = {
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
  integrantes: { orderBy: { ordem: 'asc' } },
  historico: { orderBy: { createdAt: 'asc' } },
  user: { select: { id: true, nomeCompleto: true, email: true } },
  avaliacao: { select: { nota: true, comentario: true, createdAt: true } },
} satisfies Prisma.InscricaoInclude;

export type InscricaoCompleta = Prisma.InscricaoGetPayload<{
  include: typeof INCLUIR_INSCRICAO;
}>;
export type IntegranteDaInscricao = InscricaoCompleta['integrantes'][number];
type CategoriaDaInscricao = InscricaoCompleta['categoria'];

export const TITULO_STATUS: Record<InscricaoStatus, string> = {
  AGUARDANDO_EQUIPE: 'Aguardando a equipe',
  AGUARDANDO_AUTORIZACAO: 'Aguardando a autorização do responsável',
  PENDENTE_DOCUMENTOS: 'Faltam documentos',
  EM_ANALISE: 'Documentos em análise',
  CONFIRMADA: 'Inscrição confirmada',
  LISTA_ESPERA: 'Na lista de espera',
  RECUSADA: 'Inscrição recusada',
  CANCELADA: 'Inscrição cancelada',
};

/** Dono dos documentos de um integrante: a conta dele, o dependente do responsável ou o CPF do menor sem conta. */
export function donoChaveDoIntegrante(i: {
  userId: string | null;
  dependenteId: string | null;
  cpf: string;
}): string {
  if (i.userId) return `U:${i.userId}`;
  if (i.dependenteId) return `D:${i.dependenteId}`;
  return `C:${i.cpf}`;
}

export function formatoDaCategoria(
  atletasMax: number,
): 'individual' | 'dupla' | 'equipe' {
  if (atletasMax <= 1) return 'individual';
  return atletasMax === 2 ? 'dupla' : 'equipe';
}

/** Ano usado na idade esportiva: o da prova (ou do início do evento). */
export function anoReferencia(categoria: {
  dataHoraInicio: Date | null;
  modalidade: { dataProva: Date | null; evento: { dataInicio: Date } };
}): number {
  return (
    categoria.dataHoraInicio ??
    categoria.modalidade.dataProva ??
    categoria.modalidade.evento.dataInicio
  ).getUTCFullYear();
}

export function tiposExigidos(categoria: CategoriaDaInscricao): TipoExigido[] {
  return categoria.modalidade.documentos
    .filter((d) => d.tipo.ativo)
    .map((d) => ({
      id: d.tipo.id,
      slug: d.tipo.slug,
      nome: d.tipo.nome,
      reaproveitavel: d.tipo.reaproveitavel,
    }));
}

export function prova(categoria: CategoriaDaInscricao): string {
  return `${categoria.modalidade.nome} · ${categoria.nome}`;
}

/** Lista de espera e cancelada/recusada são estados finais ou de espera: o link de convite deixa de valer só no fim. */
export function estaAtiva(status: InscricaoStatus): boolean {
  return STATUS_ATIVOS.includes(status);
}

@Injectable()
export class InscricaoEstadoService {
  constructor(private readonly prisma: PrismaService) {}

  /** Trava a linha (dentro da transação) para contagens de vaga e de equipe não se atropelarem. */
  async travarCategoria(tx: Prisma.TransactionClient, categoriaId: string) {
    await tx.$queryRaw`SELECT id FROM categorias WHERE id = ${categoriaId} FOR UPDATE`;
  }

  async travarInscricao(tx: Prisma.TransactionClient, inscricaoId: string) {
    await tx.$queryRaw`SELECT id FROM inscricoes WHERE id = ${inscricaoId} FOR UPDATE`;
  }

  async carregar(tx: Tx, id: string): Promise<InscricaoCompleta> {
    const inscricao = await tx.inscricao.findUnique({
      where: { id },
      include: INCLUIR_INSCRICAO,
    });
    if (!inscricao) throw new NotFoundException('Inscrição não encontrada.');
    return inscricao;
  }

  async registrar(tx: Tx, inscricaoId: string, tipo: string, descricao: string) {
    await tx.inscricaoHistorico.create({
      data: { inscricaoId, tipo, descricao: descricao.slice(0, 300) },
    });
  }

  /** Documentos (do perfil e desta inscrição) de cada integrante, pela chave do dono. */
  async documentosPorDono(
    tx: Tx,
    inscricao: Pick<InscricaoCompleta, 'id' | 'integrantes'>,
  ): Promise<Map<string, DocumentoDaPessoa[]>> {
    const chaves = inscricao.integrantes.map(donoChaveDoIntegrante);
    const docs = chaves.length
      ? await tx.documentoPessoa.findMany({
          where: {
            donoChave: { in: chaves },
            escopo: { in: ['PERFIL', inscricao.id] },
          },
          select: {
            id: true,
            tipoId: true,
            escopo: true,
            status: true,
            motivoRecusa: true,
            donoChave: true,
          },
        })
      : [];
    const mapa = new Map<string, DocumentoDaPessoa[]>();
    for (const chave of chaves) {
      mapa.set(
        chave,
        docs.filter((d) => d.donoChave === chave),
      );
    }
    return mapa;
  }

  /**
   * Recalcula o status e o prazo depois de qualquer mudança (alguém entrou, autorizou, enviou documento...). Grava e
   * registra na linha do tempo quando o status muda. Devolve o status anterior e o novo.
   */
  async recalcular(
    tx: Prisma.TransactionClient,
    inscricaoId: string,
    agora: Date,
  ): Promise<{ anterior: InscricaoStatus; novo: InscricaoStatus }> {
    const inscricao = await this.carregar(tx, inscricaoId);
    const anterior = inscricao.status;
    const docs = await this.documentosPorDono(tx, inscricao);
    const tipos = tiposExigidos(inscricao.categoria);
    const situacoesDocs = inscricao.integrantes.flatMap((i) =>
      documentosExigidos(
        tipos,
        docs.get(donoChaveDoIntegrante(i)) ?? [],
        inscricao.id,
      ).map((d) => d.status),
    );
    const novo = calcularStatus({
      atual: anterior,
      atletasMin: inscricao.categoria.atletasMin,
      integrantes: inscricao.integrantes,
      documentos: situacoesDocs,
    });
    // Esperando confirmar a vaga da fila: o prazo de 7 dias só começa quando o responsável confirma.
    const prazo = inscricao.filaConfirmarAte
      ? null
      : prazoAposMudanca(anterior, novo, inscricao.prazoEm, agora);
    const prazoMudou = (prazo?.getTime() ?? null) !== (inscricao.prazoEm?.getTime() ?? null);
    if (novo !== anterior || prazoMudou) {
      await tx.inscricao.update({
        where: { id: inscricaoId },
        data: {
          status: novo,
          prazoEm: prazo,
          // Prazo novo: o aviso de 24 h pode ser mandado de novo.
          ...(prazoMudou ? { avisoPrazoEnviadoEm: null } : {}),
        },
      });
    }
    if (novo !== anterior) {
      await this.registrar(tx, inscricaoId, 'status', TITULO_STATUS[novo]);
    }
    return { anterior, novo };
  }

  /** Inscrições em que a pessoa é responsável ou integrante com conta. */
  filtroParticipante(usuarioId: string): Prisma.InscricaoWhereInput {
    return {
      OR: [{ userId: usuarioId }, { integrantes: { some: { userId: usuarioId } } }],
    };
  }

  async posicaoNaFila(tx: Tx, inscricao: { id: string; categoriaId: string; createdAt: Date }) {
    return tx.inscricao.count({
      where: {
        categoriaId: inscricao.categoriaId,
        status: 'LISTA_ESPERA',
        OR: [
          { createdAt: { lt: inscricao.createdAt } },
          { createdAt: inscricao.createdAt, id: { lte: inscricao.id } },
        ],
      },
    });
  }

  async resumo(
    tx: Tx,
    inscricao: InscricaoCompleta,
    usuarioId: string,
  ): Promise<InscricaoResumo> {
    const c = inscricao.categoria;
    return {
      id: inscricao.id,
      protocolo: inscricao.protocolo,
      eventoSlug: c.modalidade.evento.slug,
      modalidadeSlug: c.modalidade.slug,
      modalidade: c.modalidade.nome,
      categoriaId: c.id,
      categoria: c.nome,
      status: inscricao.status.toLowerCase() as StatusInscricao,
      criadaEm: inscricao.createdAt.toISOString(),
      ...(inscricao.prazoEm ? { prazoEm: inscricao.prazoEm.toISOString() } : {}),
      ...(inscricao.filaConfirmarAte
        ? { filaConfirmarAte: inscricao.filaConfirmarAte.toISOString() }
        : {}),
      ...(inscricao.status === 'LISTA_ESPERA'
        ? { posicaoEspera: await this.posicaoNaFila(tx, inscricao) }
        : {}),
      ...(inscricao.nomeEquipe ? { equipe: inscricao.nomeEquipe } : {}),
      souResponsavel: inscricao.userId === usuarioId,
    };
  }

  async detalhe(
    tx: Tx,
    inscricao: InscricaoCompleta,
    usuarioId: string,
  ): Promise<InscricaoDetalhe> {
    const c = inscricao.categoria;
    const souResponsavel = inscricao.userId === usuarioId;
    const tipos = tiposExigidos(c);
    const docs = await this.documentosPorDono(tx, inscricao);
    const formato = formatoDaCategoria(c.atletasMax);

    const integrantes: IntegranteResumo[] = inscricao.integrantes.map((i) => {
      const proprio = i.userId === usuarioId;
      // O responsável cuida dos documentos de quem não tem conta (dependente e menor) e dos próprios; adulto com
      // conta envia os seus. Ninguém vê os documentos de outro adulto.
      const podeVer = proprio || (souResponsavel && !i.userId);
      const documentos: DocumentoExigido[] = podeVer
        ? documentosExigidos(tipos, docs.get(donoChaveDoIntegrante(i)) ?? [], inscricao.id)
        : [];
      return {
        id: i.id,
        nome: i.nomeCompleto,
        situacao: i.situacao === 'CONFIRMADO' ? 'confirmado' : 'falta_autorizacao',
        responsavel: i.ehResponsavel,
        menor: !i.userId && !i.dependenteId,
        dependente: Boolean(i.dependenteId),
        podeEnviar: podeVer && estaAtiva(inscricao.status),
        documentos,
      };
    });

    const linkAberto =
      souResponsavel &&
      formato !== 'individual' &&
      estaAtiva(inscricao.status) &&
      inscricao.integrantes.length < c.atletasMax &&
      inscricao.conviteToken;

    return {
      ...(await this.resumo(tx, inscricao, usuarioId)),
      formato,
      atletasMin: c.atletasMin,
      atletasMax: c.atletasMax,
      ...(linkAberto ? { conviteToken: inscricao.conviteToken! } : {}),
      integrantes,
      linhaDoTempo: inscricao.historico.map((h) => ({
        data: h.createdAt.toISOString(),
        titulo: h.descricao,
      })),
      evento: c.modalidade.evento.nome,
      ...participacao(inscricao),
    };
  }
}
