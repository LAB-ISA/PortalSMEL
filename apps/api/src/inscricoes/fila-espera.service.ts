import { Injectable } from '@nestjs/common';
import { InscricaoStatus, Prisma } from '@prisma/client';
import { STATUS_QUE_OCUPAM_VAGA } from '../common/constants/inscricao-vagas.constants';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { InscricaoEstadoService, prova } from './inscricao-estado.service';
import { FILA_CONFIRMAR_HORAS, limiteConfirmacaoFila } from './inscricao-regras';

export interface InscricaoPromovidaResumo {
  inscricaoId: string;
  protocolo: string;
  novoStatus: InscricaoStatus;
}

/**
 * Lista de espera. Quando abre vaga, o primeiro da fila sai dela na hora (a vaga fica com ele) e o responsável tem 48 h
 * para confirmar; sem confirmação, a inscrição é cancelada e a vaga passa ao próximo (ver PrazosService).
 */
@Injectable()
export class FilaEsperaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly estado: InscricaoEstadoService,
    private readonly mail: MailService,
  ) {}

  /** Tira até `quantidadeMaxima` inscrições da fila, na ordem de chegada. Chamar com a categoria travada. */
  async promoverProximos(
    tx: Prisma.TransactionClient,
    categoriaId: string,
    quantidadeMaxima: number,
    agora: Date = new Date(),
  ): Promise<InscricaoPromovidaResumo[]> {
    if (!Number.isInteger(quantidadeMaxima) || quantidadeMaxima <= 0) return [];

    const candidatos = await tx.inscricao.findMany({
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
}
