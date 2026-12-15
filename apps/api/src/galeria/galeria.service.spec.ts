import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { GaleriaService } from './galeria.service';

const ADMIN = { id: 'adm', nome: 'Carla', email: 'c@x', role: 'ADMIN' } as const;
const GESTOR = { id: 'gest', nome: 'Paulo', email: 'p@x', role: 'GESTOR_MODALIDADE' } as const;
const ARQUIVO = { buffer: Buffer.from('foto') };

const fotoRow = (extra: Record<string, unknown> = {}) => ({
  id: 'f-1',
  eventoId: 'ev-1',
  arquivo: 'a.webp',
  miniatura: 'm.webp',
  legenda: null,
  modalidadeId: 'mod-surf',
  createdAt: new Date('2027-01-20T12:00:00Z'),
  modalidade: { slug: 'surf', nome: 'Surf', coordenadorId: 'gest' },
  evento: { nome: 'Festival de Verão' },
  ...extra,
});

describe('GaleriaService', () => {
  let prisma: Record<string, Record<string, jest.Mock>>;
  let imagens: Record<string, jest.Mock>;
  let historico: { registrar: jest.Mock };
  let service: GaleriaService;

  beforeEach(() => {
    prisma = {
      evento: {
        findUnique: jest.fn().mockResolvedValue({ id: 'ev-1', nome: 'Festival de Verão', publicado: true, albumUrl: null }),
      },
      modalidade: {
        findUnique: jest.fn().mockResolvedValue({ id: 'mod-surf', nome: 'Surf', eventoId: 'ev-1', coordenadorId: 'gest' }),
      },
      fotoGaleria: {
        findMany: jest.fn().mockResolvedValue([fotoRow()]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue(fotoRow()),
        findUnique: jest.fn().mockResolvedValue(fotoRow()),
        update: jest.fn().mockResolvedValue(fotoRow()),
        delete: jest.fn().mockResolvedValue(fotoRow()),
      },
    };
    imagens = {
      salvarComMiniatura: jest.fn().mockResolvedValue({ arquivo: 'a.webp', miniatura: 'm.webp' }),
      excluir: jest.fn().mockResolvedValue(undefined),
      url: jest.fn((n: string) => `/arquivos/publicos/${n}`),
    };
    historico = { registrar: jest.fn().mockResolvedValue(undefined) };
    service = new GaleriaService(prisma as never, imagens as never, historico as never);
  });

  describe('público', () => {
    it('evento não publicado dá 404', async () => {
      prisma.evento.findUnique.mockResolvedValue({ id: 'ev-1', nome: 'X', publicado: false, albumUrl: null });
      await expect(service.listarPublica('festival')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('esconde foto de modalidade inativa, mais recentes primeiro', async () => {
      await service.listarPublica('festival');
      const args = prisma.fotoGaleria.findMany.mock.calls[0][0];
      expect(args.where).toEqual({ eventoId: 'ev-1', OR: [{ modalidadeId: null }, { modalidade: { ativa: true } }] });
      expect(args.orderBy).toEqual({ createdAt: 'desc' });
    });

    it('filtra por ?modalidade=', async () => {
      await service.listarPublica('festival', 'surf');
      expect(prisma.fotoGaleria.findMany.mock.calls[0][0].where).toEqual({
        eventoId: 'ev-1',
        modalidade: { slug: 'surf', ativa: true },
      });
    });

    it('alt usa a legenda; sem legenda, "Foto de Surf" ou "Foto do evento Festival de Verão"', async () => {
      prisma.evento.findUnique.mockResolvedValue({ id: 'ev-1', nome: 'Festival de Verão', publicado: true, albumUrl: 'https://x.com/a' });
      prisma.fotoGaleria.findMany.mockResolvedValue([
        fotoRow({ legenda: 'Final do surf' }),
        fotoRow({ id: 'f-2' }),
        fotoRow({ id: 'f-3', modalidadeId: null, modalidade: null }),
      ]);
      const g = await service.listarPublica('festival');
      expect(g.albumUrl).toBe('https://x.com/a');
      expect(g.fotos.map((f) => f.alt)).toEqual(['Final do surf', 'Foto de Surf', 'Foto do evento Festival de Verão']);
      expect(g.fotos[0]).toEqual({
        id: 'f-1',
        url: '/arquivos/publicos/a.webp',
        miniatura: '/arquivos/publicos/m.webp',
        legenda: 'Final do surf',
        alt: 'Final do surf',
        modalidadeSlug: 'surf',
        modalidadeNome: 'Surf',
      });
    });
  });

  describe('painel', () => {
    it('gestor lista só as fotos das modalidades dele', async () => {
      await service.listarAdmin('ev-1', GESTOR as never);
      expect(prisma.fotoGaleria.findMany.mock.calls[0][0].where).toEqual({
        eventoId: 'ev-1',
        modalidade: { coordenadorId: 'gest' },
      });
    });

    it('gestor envia foto da modalidade dele e registra no histórico', async () => {
      const foto = await service.enviar('ev-1', ARQUIVO, { modalidadeId: 'mod-surf', legenda: '  Final  ' }, GESTOR as never);
      expect(prisma.fotoGaleria.create.mock.calls[0][0].data).toMatchObject({
        eventoId: 'ev-1',
        modalidadeId: 'mod-surf',
        arquivo: 'a.webp',
        miniatura: 'm.webp',
        legenda: 'Final',
        enviadaPorId: 'gest',
      });
      expect(foto.modalidadeId).toBe('mod-surf');
      expect(historico.registrar).toHaveBeenCalledWith(GESTOR, expect.objectContaining({ tipo: 'foto_enviada', alvo: 'foto', alvoId: 'f-1' }));
    });

    it('gestor com modalidade de outro gestor → 404 e nada gravado', async () => {
      prisma.modalidade.findUnique.mockResolvedValue({ id: 'mod-volei', nome: 'Vôlei', eventoId: 'ev-1', coordenadorId: 'outro' });
      await expect(service.enviar('ev-1', ARQUIVO, { modalidadeId: 'mod-volei' }, GESTOR as never)).rejects.toBeInstanceOf(NotFoundException);
      expect(imagens.salvarComMiniatura).not.toHaveBeenCalled();
    });

    it('gestor não envia foto geral (sem modalidade) → 404', async () => {
      await expect(service.enviar('ev-1', ARQUIVO, {}, GESTOR as never)).rejects.toBeInstanceOf(NotFoundException);
      expect(imagens.salvarComMiniatura).not.toHaveBeenCalled();
    });

    it('admin envia foto geral', async () => {
      await service.enviar('ev-1', ARQUIVO, {}, ADMIN as never);
      expect(prisma.fotoGaleria.create.mock.calls[0][0].data).toMatchObject({ modalidadeId: null, legenda: null });
    });

    it('modalidade de outro evento → 400', async () => {
      prisma.modalidade.findUnique.mockResolvedValue({ id: 'mod-x', nome: 'X', eventoId: 'ev-2', coordenadorId: null });
      await expect(service.enviar('ev-1', ARQUIVO, { modalidadeId: 'mod-x' }, ADMIN as never)).rejects.toThrow(
        new BadRequestException('Modalidade não é deste evento.'),
      );
    });

    it('201ª foto → 409 e nada gravado', async () => {
      prisma.fotoGaleria.count.mockResolvedValue(200);
      await expect(service.enviar('ev-1', ARQUIVO, { modalidadeId: 'mod-surf' }, ADMIN as never)).rejects.toThrow(
        new ConflictException('O evento já tem 200 fotos. Remova alguma antes de enviar mais.'),
      );
      expect(imagens.salvarComMiniatura).not.toHaveBeenCalled();
    });

    it('sem arquivo → 400', async () => {
      await expect(service.enviar('ev-1', undefined, { modalidadeId: 'mod-surf' }, ADMIN as never)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('falha do banco ao criar apaga os dois arquivos', async () => {
      prisma.fotoGaleria.create.mockRejectedValue(new Error('banco fora'));
      await expect(service.enviar('ev-1', ARQUIVO, { modalidadeId: 'mod-surf' }, ADMIN as never)).rejects.toThrow('banco fora');
      expect(imagens.excluir).toHaveBeenCalledWith('a.webp');
      expect(imagens.excluir).toHaveBeenCalledWith('m.webp');
    });

    it('gestor não edita nem remove foto de outra modalidade (404)', async () => {
      prisma.fotoGaleria.findUnique.mockResolvedValue(fotoRow({ modalidade: { slug: 'volei', nome: 'Vôlei', coordenadorId: 'outro' } }));
      await expect(service.editar('f-1', { legenda: 'x' }, GESTOR as never)).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.remover('f-1', GESTOR as never)).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.fotoGaleria.update).not.toHaveBeenCalled();
      expect(prisma.fotoGaleria.delete).not.toHaveBeenCalled();
    });

    it('gestor não mexe em foto geral (404)', async () => {
      prisma.fotoGaleria.findUnique.mockResolvedValue(fotoRow({ modalidadeId: null, modalidade: null }));
      await expect(service.remover('f-1', GESTOR as never)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('gestor não move foto para modalidade de outro (404)', async () => {
      prisma.modalidade.findUnique.mockResolvedValue({ id: 'mod-volei', nome: 'Vôlei', eventoId: 'ev-1', coordenadorId: 'outro' });
      await expect(service.editar('f-1', { modalidadeId: 'mod-volei' }, GESTOR as never)).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.fotoGaleria.update).not.toHaveBeenCalled();
    });

    it('editar: legenda vazia vira null e admin move para foto geral', async () => {
      await service.editar('f-1', { legenda: '   ', modalidadeId: null }, ADMIN as never);
      expect(prisma.fotoGaleria.update.mock.calls[0][0].data).toEqual({ legenda: null, modalidadeId: null });
    });

    it('remover apaga os dois arquivos e registra no histórico', async () => {
      await service.remover('f-1', ADMIN as never);
      expect(prisma.fotoGaleria.delete).toHaveBeenCalledWith({ where: { id: 'f-1' } });
      expect(imagens.excluir).toHaveBeenCalledWith('a.webp');
      expect(imagens.excluir).toHaveBeenCalledWith('m.webp');
      expect(historico.registrar).toHaveBeenCalledWith(ADMIN, expect.objectContaining({ tipo: 'foto_removida', alvo: 'foto' }));
    });
  });
});

describe('GaleriaController (público)', () => {
  it('?modalidade repetido (vira lista) é ignorado em vez de dar 500', async () => {
    const { GaleriaController } = await import('./galeria.controller');
    const galeria = { listarPublica: jest.fn().mockResolvedValue({ albumUrl: null, fotos: [] }) };
    const controller = new GaleriaController(galeria as never);
    await controller.listar('festival', ['a', 'b'] as never);
    expect(galeria.listarPublica).toHaveBeenCalledWith('festival', undefined);
    await controller.listar('festival', 'surf');
    expect(galeria.listarPublica).toHaveBeenLastCalledWith('festival', 'surf');
  });
});
