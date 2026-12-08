import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InscricaoStatus } from '@prisma/client';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { FilaEsperaService, InscricaoPromovidaResumo } from './fila-espera.service';
import { InscricaoEstadoService, prova } from './inscricao-estado.service';
import { filtroIntegranteDoDono, InscricoesService } from './inscricoes.service';
import { PRAZO_DIAS } from './inscricao-regras';

const COM_PRAZO: InscricaoStatus[] = ['AGUARDANDO_EQUIPE', 'AGUARDANDO_AUTORIZACAO', 'PENDENTE_DOCUMENTOS'];
const DIA_MS = 24 * 60 * 60 * 1000;
export const MOTIVO_PRAZO = `Prazo de ${PRAZO_DIAS} dias esgotado`;
export const MOTIVO_FILA = 'A vaga da lista de espera não foi confirmada em 48 horas';

type Aviso = Parameters<MailService['avisar']>[0];

/**
 * Tarefa a cada 15 min: cancela inscrições com o prazo vencido, vence vagas da fila não confirmadas, avisa 24 h antes
 * do fim do prazo e passa as vagas para a fila. Pode rodar em mais de um processo ao mesmo tempo: cada cancelamento
 * confere de novo, com a categoria travada, se ainda está vencido.
 */
@Injectable()
export class PrazosService {
  private readonly logger = new Logger(PrazosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly estado: InscricaoEstadoService,
    private readonly inscricoes: InscricoesService,
    private readonly fila: FilaEsperaService,
    private readonly mail: MailService,
  ) {}

  @Cron('*/15 * * * *', { name: 'prazos-inscricao' })
  async tarefa(): Promise<void> {
    try {
      await this.verificar(new Date());
    } catch (erro) {
      this.logger.error(`Falha na verificação de prazos: ${(erro as Error).message}`);
    }
  }

  async verificar(agora: Date): Promise<{ canceladas: number; avisadas: number }> {
    const vencidas = await this.prisma.inscricao.findMany({
      where: {
        OR: [
          { status: { in: COM_PRAZO }, prazoEm: { lt: agora }, filaConfirmarAte: null },
          { status: { in: COM_PRAZO }, filaConfirmarAte: { lt: agora } },
        ],
      },
      select: { id: true },
    });
    let canceladas = 0;
    for (const { id } of vencidas) {
      if (await this.cancelarSeVencida(id, agora)) canceladas += 1;
    }
    const avisadas = await this.avisarPrazoAcabando(agora);
    return { canceladas, avisadas };
  }

  private async cancelarSeVencida(id: string, agora: Date): Promise<boolean> {
    let aviso: Aviso | null = null;
    let promovidas: InscricaoPromovidaResumo[] = [];
    await this.prisma.$transaction(async (tx) => {
      const ref = await tx.inscricao.findUniqueOrThrow({ where: { id }, select: { categoriaId: true } });
      await this.estado.travarCategoria(tx, ref.categoriaId);
      const i = await this.estado.carregar(tx, id);
      if (!COM_PRAZO.includes(i.status)) return;
      const filaVencida = Boolean(i.filaConfirmarAte && i.filaConfirmarAte < agora);
      const prazoVencido = !i.filaConfirmarAte && Boolean(i.prazoEm && i.prazoEm < agora);
      if (!filaVencida && !prazoVencido) return;
      const motivo = filaVencida ? MOTIVO_FILA : MOTIVO_PRAZO;
      await this.inscricoes.encerrar(tx, id, motivo, agora);
      promovidas = await this.fila.preencherVagas(tx, i.categoriaId, agora);
      aviso = {
        para: i.user.email,
        nome: i.user.nomeCompleto,
        assunto: 'Inscrição cancelada',
        paragrafos: [
          `A inscrição ${i.protocolo} em ${prova(i.categoria)} foi cancelada: ${motivo.toLowerCase()}.`,
          'Se ainda houver vagas, você pode fazer uma nova inscrição pelo site.',
        ],
        caminho: `/minha-conta/inscricoes/${i.id}`,
        rotuloLink: 'Ver a inscrição',
      };
    });
    if (!aviso) return false;
    await this.mail.avisar(aviso);
    await this.fila.avisarPromovidos(promovidas);
    return true;
  }

  /** Aviso único quando faltam menos de 24 h para o fim do prazo. */
  private async avisarPrazoAcabando(agora: Date): Promise<number> {
    const perto = await this.prisma.inscricao.findMany({
      where: {
        status: { in: COM_PRAZO },
        filaConfirmarAte: null,
        avisoPrazoEnviadoEm: null,
        prazoEm: { gte: agora, lt: new Date(agora.getTime() + DIA_MS) },
      },
      select: { id: true },
    });
    let enviados = 0;
    for (const { id } of perto) {
      // Marca antes de mandar, só se ninguém marcou: outro processo não manda de novo.
      const marcado = await this.prisma.inscricao.updateMany({
        where: { id, avisoPrazoEnviadoEm: null },
        data: { avisoPrazoEnviadoEm: agora },
      });
      if (marcado.count === 0) continue;
      const i = await this.estado.carregar(this.prisma, id);
      await this.mail.avisar({
        para: i.user.email,
        nome: i.user.nomeCompleto,
        assunto: 'Falta 1 dia para completar sua inscrição',
        paragrafos: [
          `A inscrição ${i.protocolo} em ${prova(i.categoria)} ainda não está completa e o prazo acaba em menos de 24 horas.`,
          'Sem completar, ela é cancelada e a vaga passa para a lista de espera.',
        ],
        caminho: `/minha-conta/inscricoes/${i.id}`,
        rotuloLink: 'Completar a inscrição',
      });
      enviados += 1;
    }
    return enviados;
  }

  /**
   * Documento recusado na análise (etapa 5 chama): cada inscrição ativa que usa o documento volta a pedir documentos.
   * Quem já estava em análise ganha um prazo novo de 7 dias; nenhuma é cancelada na hora.
   */
  async aoRecusarDocumento(documentoId: string, agora: Date = new Date()): Promise<void> {
    const doc = await this.prisma.documentoPessoa.findUnique({
      where: { id: documentoId },
      select: { donoChave: true, escopo: true, motivoRecusa: true, tipo: { select: { nome: true } } },
    });
    if (!doc) return;
    const antes = await this.prisma.inscricao.findMany({
      where: {
        status: { in: ['EM_ANALISE', 'CONFIRMADA', ...COM_PRAZO] },
        integrantes: { some: filtroIntegranteDoDono(doc.donoChave) },
      },
      select: { id: true, status: true },
    });
    const statusAntes = new Map(antes.map((a) => [a.id, a.status]));
    await this.prisma.$transaction((tx) =>
      this.inscricoes.recalcularDoDono(tx, doc.donoChave, doc.escopo === 'PERFIL' ? null : doc.escopo, agora),
    );
    const afetadas = await this.prisma.inscricao.findMany({
      where: { id: { in: [...statusAntes.keys()] }, status: 'PENDENTE_DOCUMENTOS' },
      include: { user: { select: { email: true, nomeCompleto: true } } },
    });
    for (const i of afetadas) {
      if (statusAntes.get(i.id) === 'PENDENTE_DOCUMENTOS') continue;
      await this.mail.avisar({
        para: i.user.email,
        nome: i.user.nomeCompleto,
        assunto: 'Um documento precisa ser enviado de novo',
        paragrafos: [
          `O documento "${doc.tipo.nome}" da inscrição ${i.protocolo} foi recusado${doc.motivoRecusa ? `: ${doc.motivoRecusa}` : ''}.`,
          `Envie de novo em até ${PRAZO_DIAS} dias.`,
        ],
        caminho: `/minha-conta/inscricoes/${i.id}`,
        rotuloLink: 'Enviar o documento',
      });
    }
  }
}
