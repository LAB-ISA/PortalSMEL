import { Injectable } from '@nestjs/common';
import { DocumentoPessoaStatus, InscricaoStatus, Prisma } from '@prisma/client';
import { STATUS_QUE_OCUPAM_VAGA } from '../common/constants/inscricao-vagas.constants';
import { ESCOPO_PERFIL } from '../documentos-pessoa/documentos-pessoa.service';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  donoChaveDoIntegrante,
  InscricaoEstadoService,
  prova,
} from './inscricao-estado.service';
import { FILA_CONFIRMAR_HORAS, limiteConfirmacaoFila } from './inscricao-regras';

export interface InscricaoPromovidaResumo {
  inscricaoId: string;
  protocolo: string;
  novoStatus: InscricaoStatus;
}

const SLUG_COMPROVANTE_RESIDENCIA = 'comprovante-residencia';

/** Compara cidade informada com Saquarema sem diferenciar acento, caixa ou espaços. */
export function ehSaquarema(cidade?: string | null): boolean {
  if (!cidade) return false;
  const normalizada = cidade
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
  return normalizada === 'saquarema';
}

type StatusComprovanteEquipe = 'aprovado' | 'em_analise' | 'pendente';

/**
 * Lista de espera. Quando abre vaga:
 * - Se a modalidade exige comprovante de residência, quem tiver TODOS os integrantes declarando Saquarema tem
 *   prioridade na ordem de chegada (`createdAt ASC`): se o 1º estiver aprovado, sobe; se ainda estiver `EM_ANALISE`,
 *   ativa a trava de justiça (segura a vaga sem deixar o próximo furar); só passa para a fila geral se não houver
 *   morador pronto ou em análise.
 * - Sem comprovante de residência na modalidade, segue a ordem de chegada pura.
 */
@Injectable()
export class FilaEsperaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly estado: InscricaoEstadoService,
    private readonly mail: MailService,
  ) {}

  /** Tira até `quantidadeMaxima` inscrições da fila, respeitando prioridade + trava de justiça. */
  async promoverProximos(
    tx: Prisma.TransactionClient,
    categoriaId: string,
    quantidadeMaxima: number,
    agora: Date = new Date(),
  ): Promise<InscricaoPromovidaResumo[]> {
    if (!Number.isInteger(quantidadeMaxima) || quantidadeMaxima <= 0) return [];

    const exigeComprovante = await this.tipoComprovanteDaCategoria(tx, categoriaId);
    const candidatos = exigeComprovante
      ? await this.selecionarComPrioridadeSaquarema(
          tx,
          categoriaId,
          quantidadeMaxima,
          exigeComprovante,
        )
      : await tx.inscricao.findMany({
          where: { categoriaId, status: InscricaoStatus.LISTA_ESPERA },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          take: quantidadeMaxima,
          select: { id: true, protocolo: true },
        });

    const promovidas: InscricaoPromovidaResumo[] = [];
    for (const c of candidatos) {
      // Sai da fila com um status provisório; o recálculo define o real pela equipe e pelos documentos.
      await tx.inscricao.update({
        where: { id: c.id },
        data: {
          status: InscricaoStatus.AGUARDANDO_EQUIPE,
          filaConfirmarAte: limiteConfirmacaoFila(agora),
          prazoEm: null,
        },
      });
      await this.estado.registrar(
        tx,
        c.id,
        'vaga',
        `Vaga liberada: confirme em até ${FILA_CONFIRMAR_HORAS} horas`,
      );
      const { novo } = await this.estado.recalcular(tx, c.id, agora);
      promovidas.push({ inscricaoId: c.id, protocolo: c.protocolo, novoStatus: novo });
    }
    return promovidas;
  }

  /** Ocupa as vagas livres da categoria com a fila. Chamar com a categoria travada. */
  async preencherVagas(
    tx: Prisma.TransactionClient,
    categoriaId: string,
    agora: Date = new Date(),
  ): Promise<InscricaoPromovidaResumo[]> {
    const categoria = await tx.categoria.findUniqueOrThrow({
      where: { id: categoriaId },
      select: { limiteVagas: true },
    });
    const ocupadas = await tx.inscricao.count({
      where: { categoriaId, status: { in: STATUS_QUE_OCUPAM_VAGA } },
    });
    return this.promoverProximos(tx, categoriaId, categoria.limiteVagas - ocupadas, agora);
  }

  /** E-mail de vaga liberada para o responsável de cada inscrição promovida (depois da transação). */
  async avisarPromovidos(promovidas: InscricaoPromovidaResumo[]): Promise<void> {
    for (const p of promovidas) {
      const i = await this.estado.carregar(this.prisma, p.inscricaoId);
      await this.mail.avisar({
        para: i.user.email,
        nome: i.user.nomeCompleto,
        assunto: 'Abriu uma vaga para você',
        paragrafos: [
          `Abriu uma vaga em ${prova(i.categoria)} e ela está reservada para a inscrição ${i.protocolo}.`,
          `Confirme em até ${FILA_CONFIRMAR_HORAS} horas. Sem confirmação, a vaga passa para a próxima pessoa da fila.`,
        ],
        caminho: `/minha-conta/inscricoes/${i.id}`,
        rotuloLink: 'Confirmar a vaga',
      });
    }
  }

  private async tipoComprovanteDaCategoria(
    tx: Prisma.TransactionClient,
    categoriaId: string,
  ): Promise<{ id: string; reaproveitavel: boolean } | null> {
    const modDoc = await tx.modalidadeDocumento?.findFirst?.({
      where: {
        modalidade: { categorias: { some: { id: categoriaId } } },
        tipo: { slug: SLUG_COMPROVANTE_RESIDENCIA, ativo: true },
      },
      select: { tipo: { select: { id: true, reaproveitavel: true } } },
    });
    return modDoc?.tipo ?? null;
  }

  private async selecionarComPrioridadeSaquarema(
    tx: Prisma.TransactionClient,
    categoriaId: string,
    quantidadeMaxima: number,
    tipoComprovante: { id: string; reaproveitavel: boolean },
  ): Promise<{ id: string; protocolo: string }[]> {
    const fila = await tx.inscricao.findMany({
      where: { categoriaId, status: InscricaoStatus.LISTA_ESPERA },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        protocolo: true,
        user: { select: { cidade: true } },
        integrantes: {
          select: {
            userId: true,
            dependenteId: true,
            cpf: true,
            user: { select: { cidade: true } },
            dependente: { select: { responsavel: { select: { cidade: true } } } },
          },
        },
      },
    });
    if (fila.length === 0) return [];

    const chaves = new Set<string>();
    const inscricaoIds = fila.map((c) => c.id);
    for (const c of fila) {
      for (const m of c.integrantes) chaves.add(donoChaveDoIntegrante(m));
    }

    const docs = chaves.size
      ? await tx.documentoPessoa.findMany({
          where: {
            tipoId: tipoComprovante.id,
            donoChave: { in: [...chaves] },
            escopo: tipoComprovante.reaproveitavel ? ESCOPO_PERFIL : { in: inscricaoIds },
          },
          select: { donoChave: true, escopo: true, status: true },
        })
      : [];

    const docStatusMap = new Map<string, DocumentoPessoaStatus>();
    for (const d of docs) {
      docStatusMap.set(`${d.donoChave}|${d.escopo}`, d.status);
    }

    const avaliados = fila.map((c) => {
      const todosSaquarema =
        c.integrantes.length > 0 &&
        c.integrantes.every((m) => {
          const cidade = m.userId
            ? m.user?.cidade
            : (m.dependente?.responsavel?.cidade ?? c.user.cidade);
          return ehSaquarema(cidade);
        });

      const statusComprovante = this.statusComprovanteEquipe(
        c.id,
        c.integrantes,
        tipoComprovante.reaproveitavel,
        docStatusMap,
      );

      return { id: c.id, protocolo: c.protocolo, todosSaquarema, statusComprovante };
    });

    const selecionados: { id: string; protocolo: string }[] = [];
    const selecionadosIds = new Set<string>();
    let travaAtiva = false;

    for (const c of avaliados) {
      if (selecionados.length >= quantidadeMaxima) break;
      if (!c.todosSaquarema) continue;
      if (c.statusComprovante === 'aprovado') {
        selecionados.push({ id: c.id, protocolo: c.protocolo });
        selecionadosIds.add(c.id);
      } else if (c.statusComprovante === 'em_analise') {
        // Trava de justiça: 1º morador na fila já enviou o comprovante e aguarda conferência;
        // seguramos a vaga para evitar que quem chegou depois passe na frente.
        travaAtiva = true;
        break;
      }
    }

    if (!travaAtiva && selecionados.length < quantidadeMaxima) {
      for (const c of avaliados) {
        if (selecionados.length >= quantidadeMaxima) break;
        if (selecionadosIds.has(c.id)) continue;
        selecionados.push({ id: c.id, protocolo: c.protocolo });
        selecionadosIds.add(c.id);
      }
    }

    return selecionados;
  }

  private statusComprovanteEquipe(
    inscricaoId: string,
    integrantes: { userId: string | null; dependenteId: string | null; cpf: string }[],
    reaproveitavel: boolean,
    docStatusMap: Map<string, DocumentoPessoaStatus>,
  ): StatusComprovanteEquipe {
    if (integrantes.length === 0) return 'pendente';
    const escopo = reaproveitavel ? ESCOPO_PERFIL : inscricaoId;
    let todosAprovados = true;
    for (const m of integrantes) {
      const status = docStatusMap.get(`${donoChaveDoIntegrante(m)}|${escopo}`);
      if (!status || status === DocumentoPessoaStatus.RECUSADO) return 'pendente';
      if (status !== DocumentoPessoaStatus.APROVADO) todosAprovados = false;
    }
    return todosAprovados ? 'aprovado' : 'em_analise';
  }
}
