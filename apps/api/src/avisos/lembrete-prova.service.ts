import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InscricaoStatus } from '@prisma/client';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { destinatariosSemRepetir } from './avisos.service';

const FUSO = 'America/Sao_Paulo';

/** O dia seguinte ao de `agora` no horário de Saquarema, como AAAA-MM-DD. */
export function amanhaEmSaquarema(agora: Date): string {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);
  const d = new Date(`${hoje}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Lembrete da véspera: de hora em hora, das 9h às 20h, manda e-mail para as inscrições confirmadas cuja prova é
 * amanhã (horário, local com mapa e o que levar). Cada inscrição recebe uma vez só, mesmo com mais de um processo.
 */
@Injectable()
export class LembreteProvaService {
  private readonly logger = new Logger(LembreteProvaService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  @Cron('0 9-20 * * *', { name: 'lembrete-prova', timeZone: FUSO })
  async tarefa(): Promise<void> {
    try {
      const n = await this.enviarLembretes(new Date());
      if (n) this.logger.log(`Lembrete da prova enviado para ${n} inscrição(ões).`);
    } catch (erro) {
      this.logger.error(`Falha ao enviar os lembretes da prova: ${(erro as Error).message}`);
    }
  }

  async enviarLembretes(agora: Date): Promise<number> {
    const inscricoes = await this.prisma.inscricao.findMany({
      where: {
        status: InscricaoStatus.CONFIRMADA,
        lembreteEnviadoEm: null,
        categoria: { modalidade: { dataProva: new Date(`${amanhaEmSaquarema(agora)}T00:00:00.000Z`) } },
      },
      select: {
        id: true,
        protocolo: true,
        user: { select: { email: true, nomeCompleto: true } },
        integrantes: { select: { user: { select: { email: true, nomeCompleto: true } } } },
        categoria: {
          select: { nome: true, modalidade: { select: { nome: true, local: true, dataResumo: true, horarioResumo: true } } },
        },
      },
    });
    let enviados = 0;
    for (const i of inscricoes) {
      const marcada = await this.prisma.inscricao.updateMany({
        where: { id: i.id, lembreteEnviadoEm: null },
        data: { lembreteEnviadoEm: agora },
      });
      if (marcada.count === 0) continue;
      const m = i.categoria.modalidade;
      const mapa = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${m.local}, Saquarema - RJ`)}`;
      const paragrafos = [
        `Amanhã é a prova de ${m.nome} · ${i.categoria.nome}.`,
        `Quando: ${[m.dataResumo, m.horarioResumo].filter(Boolean).join(', ')}.`,
        `Onde: ${m.local}. Mapa: ${mapa}`,
        `Leve um documento com foto e o comprovante da inscrição (protocolo ${i.protocolo}), no celular ou impresso.`,
        'Não vai poder ir? Cancele a inscrição no site para a vaga passar para quem está na lista de espera.',
      ];
      for (const p of destinatariosSemRepetir([i])) {
        await this.mail.avisar({
          para: p.email,
          nome: p.nome,
          assunto: `Amanhã tem prova: ${m.nome} · ${i.categoria.nome}`,
          paragrafos,
          caminho: `/minha-conta/inscricoes/${i.id}`,
          rotuloLink: 'Ver a inscrição',
        });
      }
      enviados += 1;
    }
    return enviados;
  }
}
