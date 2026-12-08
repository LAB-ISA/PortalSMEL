import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { PRAZO_DIAS } from '../inscricoes/inscricao-regras';
import { STATUS_MATRICULA_OCUPA_VAGA } from './matricula-regras';
import { MatriculaPromovida, MatriculasService } from './matriculas.service';

const DIA_MS = 24 * 60 * 60 * 1000;
export const MOTIVO_PRAZO_MATRICULA = `Prazo de ${PRAZO_DIAS} dias para os documentos esgotado`;
export const MOTIVO_FILA_MATRICULA = 'A vaga da lista de espera não foi confirmada em 48 horas';

type Aviso = Parameters<MailService['avisar']>[0];

/**
 * Tarefa a cada 15 min, como a das inscrições: cancela matrículas sem documentos depois de 7 dias e vagas da fila não
 * confirmadas em 48 h, avisa 24 h antes do fim do prazo e passa a vaga para a fila. Cada cancelamento confere de novo,
 * com a turma travada e o status recalculado (um documento pode ter chegado pelo perfil).
 */
@Injectable()
export class PrazosMatriculaService {
  private readonly logger = new Logger(PrazosMatriculaService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly matriculas: MatriculasService,
    private readonly mail: MailService,
  ) {}

  @Cron('*/15 * * * *', { name: 'prazos-matricula' })
  async tarefa(): Promise<void> {
    try {
      await this.verificar(new Date());
    } catch (erro) {
      this.logger.error(`Falha na verificação de prazos das matrículas: ${(erro as Error).message}`);
    }
  }

  async verificar(agora: Date): Promise<{ canceladas: number; avisadas: number }> {
    const vencidas = await this.prisma.matricula.findMany({
      where: {
        OR: [
          { status: 'PENDENTE_DOCUMENTOS', prazoEm: { lt: agora }, filaConfirmarAte: null },
          { status: { in: STATUS_MATRICULA_OCUPA_VAGA }, filaConfirmarAte: { lt: agora } },
        ],
      },
      select: { id: true },
    });
    let canceladas = 0;
    for (const { id } of vencidas) {
      if (await this.cancelarSeVencida(id, agora)) canceladas += 1;
    }
    return { canceladas, avisadas: await this.avisarPrazoAcabando(agora) };
  }

  private async cancelarSeVencida(id: string, agora: Date): Promise<boolean> {
    let aviso: Aviso | null = null;
    let promovidas: MatriculaPromovida[] = [];
    await this.prisma.$transaction(async (tx) => {
      const ref = await tx.matricula.findUniqueOrThrow({ where: { id }, select: { turmaId: true } });
      await this.matriculas.travarTurma(tx, ref.turmaId);
      await this.matriculas.recalcular(tx, id, agora);
      const m = await this.matriculas.carregar(tx, id);
      if (!STATUS_MATRICULA_OCUPA_VAGA.includes(m.status)) return;
      const filaVencida = Boolean(m.filaConfirmarAte && m.filaConfirmarAte < agora);
      const prazoVencido =
        !m.filaConfirmarAte && m.status === 'PENDENTE_DOCUMENTOS' && Boolean(m.prazoEm && m.prazoEm < agora);
      if (!filaVencida && !prazoVencido) return;
      const motivo = filaVencida ? MOTIVO_FILA_MATRICULA : MOTIVO_PRAZO_MATRICULA;
      await this.matriculas.encerrar(tx, id, motivo, agora);
      promovidas = await this.matriculas.preencherVagas(tx, m.turmaId, agora);
      aviso = {
        para: m.user.email,
        nome: m.user.nomeCompleto,
        assunto: 'Matrícula cancelada',
        paragrafos: [
          `A matrícula ${m.protocolo} de ${m.alunoNome} em ${m.turma.projeto.nome} · ${m.turma.nome} foi cancelada: ${motivo.toLowerCase()}.`,
          'Se ainda houver vagas, você pode fazer uma nova matrícula pelo site.',
        ],
        caminho: `/minha-conta/matriculas/${m.id}`,
        rotuloLink: 'Ver a matrícula',
      };
    });
    if (!aviso) return false;
    await this.mail.avisar(aviso);
    await this.matriculas.avisarPromovidas(promovidas);
    return true;
  }

  /** Aviso único quando faltam menos de 24 h para o fim do prazo dos documentos. */
  private async avisarPrazoAcabando(agora: Date): Promise<number> {
    const perto = await this.prisma.matricula.findMany({
      where: {
        status: 'PENDENTE_DOCUMENTOS',
        filaConfirmarAte: null,
        avisoPrazoEnviadoEm: null,
        prazoEm: { gte: agora, lt: new Date(agora.getTime() + DIA_MS) },
      },
      select: { id: true },
    });
    let enviados = 0;
    for (const { id } of perto) {
      // Um documento pode ter chegado pelo perfil: recalcula antes de avisar.
      const status = await this.prisma.$transaction(async (tx) => {
        const ref = await tx.matricula.findUniqueOrThrow({ where: { id }, select: { turmaId: true } });
        await this.matriculas.travarTurma(tx, ref.turmaId);
        await this.matriculas.recalcular(tx, id, agora);
        return (await tx.matricula.findUniqueOrThrow({ where: { id }, select: { status: true } })).status;
      });
      if (status !== 'PENDENTE_DOCUMENTOS') continue;
      const marcado = await this.prisma.matricula.updateMany({
        where: { id, avisoPrazoEnviadoEm: null },
        data: { avisoPrazoEnviadoEm: agora },
      });
      if (marcado.count === 0) continue;
      const m = await this.matriculas.carregar(this.prisma, id);
      await this.mail.avisar({
        para: m.user.email,
        nome: m.user.nomeCompleto,
        assunto: 'Falta 1 dia para enviar os documentos da matrícula',
        paragrafos: [
          `A matrícula ${m.protocolo} de ${m.alunoNome} em ${m.turma.projeto.nome} · ${m.turma.nome} ainda espera documentos e o prazo acaba em menos de 24 horas.`,
          'Sem os documentos, ela é cancelada e a vaga passa para a lista de espera.',
        ],
        caminho: `/minha-conta/matriculas/${m.id}`,
        rotuloLink: 'Enviar os documentos',
      });
      enviados += 1;
    }
    return enviados;
  }
}
