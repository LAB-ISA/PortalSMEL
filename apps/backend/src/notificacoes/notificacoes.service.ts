import { Injectable } from '@nestjs/common';
import { NotificacoesDaConta } from '@festival-de-verao/shared-types';
import { PrismaService } from '../prisma/prisma.service';
import { JANELA_DIAS, montarNotificacoes } from './montar-notificacoes';

/** Central de notificações da conta: lê inscrições, documentos e avisos e devolve a lista pronta. */
@Injectable()
export class NotificacoesService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(userId: string, agora = new Date()): Promise<NotificacoesDaConta> {
    const desde = new Date(agora.getTime() - JANELA_DIAS * 86_400_000);
    const [usuario, inscricoes, documentos] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { notificacoesLidasAte: true } }),
      this.prisma.inscricao.findMany({
        where: { OR: [{ userId }, { integrantes: { some: { userId } } }] },
        select: {
          id: true,
          protocolo: true,
          userId: true,
          status: true,
          createdAt: true,
          prazoEm: true,
          filaConfirmarAte: true,
          categoria: {
            select: {
              id: true,
              nome: true,
              dataHoraInicio: true,
              modalidade: { select: { id: true, nome: true, local: true, horarioResumo: true, dataProva: true } },
            },
          },
          historico: {
            where: { createdAt: { gte: desde } },
            orderBy: { createdAt: 'asc' },
            select: { id: true, tipo: true, descricao: true, createdAt: true },
          },
        },
      }),
      this.prisma.documentoPessoa.findMany({
        where: {
          avaliadoEm: { gte: desde },
          OR: [{ usuarioId: userId }, { dependente: { responsavelId: userId } }],
        },
        select: {
          id: true,
          status: true,
          motivoRecusa: true,
          avaliadoEm: true,
          escopo: true,
          tipo: { select: { nome: true } },
          dependente: { select: { nomeCompleto: true } },
        },
      }),
    ]);

    const modalidades = [...new Set(inscricoes.map((i) => i.categoria.modalidade.id))];
    const avisos = modalidades.length
      ? await this.prisma.avisoInscritos.findMany({
          where: { modalidadeId: { in: modalidades }, createdAt: { gte: desde } },
          select: { id: true, assunto: true, mensagem: true, createdAt: true, modalidadeId: true, categoriaId: true, incluiuListaEspera: true },
        })
      : [];

    return montarNotificacoes(
      {
        inscricoes: inscricoes.map(({ userId: dono, ...i }) => ({ ...i, souResponsavel: dono === userId })),
        documentos: documentos.map((d) => ({
          id: d.id,
          tipo: d.tipo.nome,
          dependente: d.dependente?.nomeCompleto ?? null,
          status: d.status,
          motivoRecusa: d.motivoRecusa,
          avaliadoEm: d.avaliadoEm,
          escopo: d.escopo,
        })),
        avisos,
        lidasAte: usuario?.notificacoesLidasAte ?? null,
      },
      agora,
    );
  }

  /** "Marcar todas como lidas": tudo o que aconteceu até agora deixa de contar como novo. */
  async marcarLidas(userId: string, agora = new Date()): Promise<void> {
    await this.prisma.user.update({ where: { id: userId }, data: { notificacoesLidasAte: agora } });
  }
}
