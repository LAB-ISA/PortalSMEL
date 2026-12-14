import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AvaliacoesService, participacao } from './avaliacoes.service';

const ADMIN = { id: 'adm', nome: 'Carla', email: 'c@x', role: 'ADMIN' } as const;
const GESTOR = { id: 'gest', nome: 'Paulo', email: 'p@x', role: 'GESTOR_MODALIDADE' } as const;

describe('participacao (detalhe da inscrição)', () => {
  it('presente só com a inscrição confirmada e o check-in marcado', () => {
    expect(participacao({ status: 'CONFIRMADA', presencaDia: 'PRESENTE', avaliacao: null }).presente).toBe(true);
    expect(participacao({ status: 'CONFIRMADA', presencaDia: 'FALTOU', avaliacao: null }).presente).toBe(false);
    expect(participacao({ status: 'CANCELADA', presencaDia: 'PRESENTE', avaliacao: null }).presente).toBe(false);
  });

  it('devolve a resposta da pesquisa com a data em ISO', () => {
    const criada = new Date('2027-01-20T12:00:00Z');
    expect(
      participacao({ status: 'CONFIRMADA', presencaDia: 'PRESENTE', avaliacao: { nota: 4, comentario: 'Boa', createdAt: criada } }).avaliacao,
    ).toEqual({ nota: 4, comentario: 'Boa', criadaEm: '2027-01-20T12:00:00.000Z' });
    expect(participacao({ status: 'CONFIRMADA', presencaDia: 'PRESENTE' }).avaliacao).toBeNull();
  });
});

describe('AvaliacoesService', () => {
  let prisma: Record<string, Record<string, jest.Mock>>;
  let service: AvaliacoesService;
  const inscricao = (extra: Record<string, unknown> = {}) => ({
    userId: 'u1',
    status: 'CONFIRMADA',
    presencaDia: 'PRESENTE',
    avaliacao: null,
    ...extra,
  });

  beforeEach(() => {
    prisma = {
      inscricao: { findUnique: jest.fn().mockResolvedValue(inscricao()), count: jest.fn().mockResolvedValue(0) },
      avaliacaoInscricao: {
        create: jest.fn().mockResolvedValue({ nota: 5, comentario: null, createdAt: new Date('2027-01-20T12:00:00Z') }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      evento: { findUnique: jest.fn().mockResolvedValue({ id: 'ev1' }) },
      modalidade: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new AvaliacoesService(prisma as never);
  });

  describe('avaliar', () => {
    it('o responsável presente responde uma vez; o comentário vazio vira null', async () => {
      const r = await service.avaliar('u1', 'insc-1', { nota: 5, comentario: '   ' });
      expect(prisma.avaliacaoInscricao.create).toHaveBeenCalledWith({
        data: { inscricaoId: 'insc-1', nota: 5, comentario: null },
        select: { nota: true, comentario: true, createdAt: true },
      });
      expect(r).toEqual({ nota: 5, comentario: null, criadaEm: '2027-01-20T12:00:00.000Z' });
    });

    it('inscrição de outra pessoa (ou que não existe) é 404', async () => {
      prisma.inscricao.findUnique.mockResolvedValueOnce(inscricao({ userId: 'outra' }));
      await expect(service.avaliar('u1', 'insc-1', { nota: 3 })).rejects.toThrow(NotFoundException);
      prisma.inscricao.findUnique.mockResolvedValueOnce(null);
      await expect(service.avaliar('u1', 'insc-1', { nota: 3 })).rejects.toThrow(NotFoundException);
    });

    it('sem presença no check-in, ou já respondida, é 409', async () => {
      prisma.inscricao.findUnique.mockResolvedValueOnce(inscricao({ presencaDia: 'PENDENTE' }));
      await expect(service.avaliar('u1', 'insc-1', { nota: 3 })).rejects.toThrow(ConflictException);
      prisma.inscricao.findUnique.mockResolvedValueOnce(inscricao({ avaliacao: { id: 'a1' } }));
      await expect(service.avaliar('u1', 'insc-1', { nota: 3 })).rejects.toThrow(ConflictException);
      // Dois cliques ao mesmo tempo: o índice único segura o segundo.
      prisma.avaliacaoInscricao.create.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' }),
      );
      await expect(service.avaliar('u1', 'insc-1', { nota: 3 })).rejects.toThrow(ConflictException);
      expect(prisma.avaliacaoInscricao.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('resumo do painel', () => {
    it('média, distribuição e comentários por modalidade; presentes para a taxa de resposta', async () => {
      prisma.modalidade.findMany.mockResolvedValue([
        { id: 'm1', nome: 'Surf' },
        { id: 'm2', nome: 'Altinha' },
      ]);
      prisma.inscricao.count.mockResolvedValue(10);
      const quando = (d: number) => new Date(Date.UTC(2027, 0, d));
      prisma.avaliacaoInscricao.findMany.mockResolvedValue([
        { nota: 5, comentario: 'Ótimo', createdAt: quando(3), inscricao: { categoria: { nome: 'Open', modalidadeId: 'm1' } } },
        { nota: 4, comentario: null, createdAt: quando(2), inscricao: { categoria: { nome: 'Open', modalidadeId: 'm1' } } },
        { nota: 2, comentario: '', createdAt: quando(1), inscricao: { categoria: { nome: 'Sub 14', modalidadeId: 'm1' } } },
      ]);

      const r = await service.resumo(ADMIN, 'festival');

      expect(r.total).toBe(3);
      expect(r.media).toBe(3.7);
      expect(r.presentes).toBe(10);
      expect(r.modalidades).toEqual([
        {
          modalidadeId: 'm1',
          modalidade: 'Surf',
          total: 3,
          media: 3.7,
          distribuicao: [0, 1, 0, 1, 1],
          comentarios: [{ nota: 5, comentario: 'Ótimo', categoria: 'Open', criadaEm: quando(3).toISOString() }],
        },
      ]);
    });

    it('gestor só vê as modalidades que coordena; admin vê todas', async () => {
      await service.resumo(GESTOR, 'festival');
      expect(prisma.modalidade.findMany.mock.calls[0][0].where).toEqual({ eventoId: 'ev1', coordenadorId: 'gest' });
      await service.resumo(ADMIN, 'festival');
      expect(prisma.modalidade.findMany.mock.calls[1][0].where).toEqual({ eventoId: 'ev1' });
    });

    it('evento que não existe é 404; sem respostas, média null', async () => {
      const vazio = await service.resumo(ADMIN, 'festival');
      expect(vazio).toEqual({ total: 0, media: null, presentes: 0, modalidades: [] });
      prisma.evento.findUnique.mockResolvedValue(null);
      await expect(service.resumo(ADMIN, 'nao-existe')).rejects.toThrow(NotFoundException);
    });
  });
});
