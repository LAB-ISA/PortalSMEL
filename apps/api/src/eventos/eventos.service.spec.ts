import { NotFoundException } from '@nestjs/common';
import { ImagensPublicasService } from '../common/storage/imagens-publicas.service';
import { PrismaService } from '../prisma/prisma.service';
import { EventosController } from './eventos.controller';
import { EventosService } from './eventos.service';

describe('EventosService', () => {
  const evento = { findMany: jest.fn(), findFirst: jest.fn() };
  const imagens = { url: jest.fn((n: string | null) => n) };
  let service: EventosService;

  beforeEach(() => {
    jest.resetAllMocks();
    imagens.url.mockImplementation((n: string | null) => n);
    service = new EventosService(
      { evento } as unknown as PrismaService,
      imagens as unknown as ImagensPublicasService,
    );
  });

  it('listar filtra publicados, modalidades ativas e ordena por dataInicio', async () => {
    evento.findMany.mockResolvedValue([]);
    await expect(service.listar()).resolves.toEqual([]);
    const args = evento.findMany.mock.calls[0][0];
    expect(args.where).toEqual({ publicado: true });
    expect(args.orderBy).toEqual({ dataInicio: 'asc' });
    expect(args.include.modalidades.where).toEqual({ ativa: true });
  });

  it('evento despublicado ou inexistente dá 404', async () => {
    evento.findFirst.mockResolvedValue(null);
    await expect(service.buscar('x')).rejects.toThrow(
      new NotFoundException('Evento não encontrado.'),
    );
    expect(evento.findFirst.mock.calls[0][0].where).toEqual({ slug: 'x', publicado: true });
  });

  it('modalidade inativa ou inexistente dá 404', async () => {
    evento.findFirst.mockResolvedValue({ slug: 'f', modalidades: [] });
    await expect(service.buscarModalidade('f', 'surf')).rejects.toThrow(
      new NotFoundException('Modalidade não encontrada.'),
    );
    const args = evento.findFirst.mock.calls[0][0];
    expect(args.where).toEqual({ slug: 'f', publicado: true });
    expect(args.include.modalidades.where).toEqual({ slug: 'surf', ativa: true });
  });

  it('evento despublicado nas modalidades dá 404 de evento', async () => {
    evento.findFirst.mockResolvedValue(null);
    await expect(service.buscarModalidade('f', 'surf')).rejects.toThrow(
      'Evento não encontrado.',
    );
  });
});

describe('EventosController', () => {
  it('não sofre rate limit (SkipThrottle)', () => {
    expect(Reflect.getMetadata('THROTTLER:SKIPdefault', EventosController)).toBe(true);
  });
});
