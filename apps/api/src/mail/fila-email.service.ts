import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { ESPERAS_MINUTOS, RESERVA_MINUTOS } from './fila-email.constants';
import { MailService, MensagemEmail } from './mail.service';

export { ESPERAS_MINUTOS } from './fila-email.constants';

const LOTE = 50;
const minutos = (n: number) => n * 60_000;

/**
 * Fila de e-mails no banco: avisos que falharam no envio direto e os avisos em massa. A cada 5 min (e logo depois de
 * um aviso em massa) envia o que está na hora. Pode rodar em mais de um processo: cada e-mail é reservado antes.
 */
@Injectable()
export class FilaEmailService {
  private readonly logger = new Logger(FilaEmailService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  @Cron('*/5 * * * *', { name: 'fila-email' })
  async tarefa(): Promise<void> {
    try {
      await this.processar(new Date());
    } catch (erro) {
      this.logger.error(`Falha ao processar a fila de e-mails: ${(erro as Error).message}`);
    }
  }

  /** Guarda mensagens para enviar já (avisos em massa). */
  async enfileirarVarios(mensagens: MensagemEmail[], avisoId: string | null, agora = new Date()): Promise<void> {
    if (mensagens.length === 0) return;
    await this.prisma.emailPendente.createMany({
      data: mensagens.map((m) => ({
        para: m.to,
        assunto: m.subject,
        texto: m.text,
        html: m.html,
        proximaTentativaEm: agora,
        avisoId,
      })),
    });
  }

  /** Envia o que está na hora, em lotes, até acabar. */
  async processar(agora: Date): Promise<{ enviados: number; falhas: number }> {
    let enviados = 0;
    let falhas = 0;
    for (;;) {
      const lote = await this.prisma.emailPendente.findMany({
        where: { enviadoEm: null, falhouEm: null, proximaTentativaEm: { lte: agora } },
        orderBy: { createdAt: 'asc' },
        take: LOTE,
        select: { id: true, para: true, assunto: true, texto: true, html: true, tentativas: true },
      });
      for (const e of lote) {
        const reservado = await this.prisma.emailPendente.updateMany({
          where: { id: e.id, enviadoEm: null, falhouEm: null, proximaTentativaEm: { lte: agora } },
          data: { proximaTentativaEm: new Date(agora.getTime() + minutos(RESERVA_MINUTOS)) },
        });
        if (reservado.count === 0) continue;
        const tentativas = e.tentativas + 1;
        try {
          await this.mail.enviarMensagem({ to: e.para, subject: e.assunto, text: e.texto, html: e.html });
          await this.prisma.emailPendente.update({
            where: { id: e.id },
            data: { enviadoEm: agora, texto: '', html: '', ultimoErro: null, tentativas },
          });
          enviados += 1;
        } catch (erro) {
          const ultimoErro = (erro as Error).message.slice(0, 500);
          const desistiu = tentativas > ESPERAS_MINUTOS.length;
          await this.prisma.emailPendente.update({
            where: { id: e.id },
            data: desistiu
              ? { tentativas, ultimoErro, falhouEm: agora }
              : { tentativas, ultimoErro, proximaTentativaEm: new Date(agora.getTime() + minutos(ESPERAS_MINUTOS[tentativas - 1])) },
          });
          if (desistiu) this.logger.warn(`E-mail "${e.assunto}" desistido depois de ${tentativas} tentativas: ${ultimoErro}`);
          falhas += 1;
        }
      }
      if (lote.length < LOTE) break;
    }
    return { enviados, falhas };
  }
}
