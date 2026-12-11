import { BadRequestException } from '@nestjs/common';
import { BuscaService, normalizar, ordenarPorTitulo, palavrasDaBusca } from './busca.service';

describe('BuscaService', () => {
  let prisma: Record<string, { findMany: jest.Mock }>;
  let service: BuscaService;

  beforeEach(() => {
    prisma = {
      evento: { findMany: jest.fn().mockResolvedValue([]) },
      modalidade: { findMany: jest.fn().mockResolvedValue([]) },
      projeto: { findMany: jest.fn().mockResolvedValue([]) },
      noticia: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new BuscaService(prisma as never);
  });

  it('cada palavra precisa aparecer em algum campo, só no que está publicado', async () => {
    await service.buscar('  surf   itaúna ');
    const where = prisma.modalidade.findMany.mock.calls[0][0].where;
    expect(where).toEqual({
      ativa: true,
      evento: { publicado: true },
      AND: [
        { OR: [{ nome: { contains: 'surf' } }, { descricao: { contains: 'surf' } }, { local: { contains: 'surf' } }] },
        { OR: [{ nome: { contains: 'itaúna' } }, { descricao: { contains: 'itaúna' } }, { local: { contains: 'itaúna' } }] },
      ],
    });
    expect(prisma.noticia.findMany.mock.calls[0][0].where.publicada).toBe(true);
    expect(prisma.projeto.findMany.mock.calls[0][0].where.ativo).toBe(true);
    expect(prisma.evento.findMany.mock.calls[0][0].where.publicado).toBe(true);
  });

  it('monta os caminhos do site e conta o total', async () => {
    prisma.modalidade.findMany.mockResolvedValue([
      { slug: 'surf', nome: 'Surf', local: 'Itaúna', evento: { slug: 'festival-de-verao', nome: 'Festival de Verão' } },
    ]);
    prisma.noticia.findMany.mockResolvedValue([
      { slug: 'abertas', titulo: 'Inscrições abertas', resumo: 'Corra!', data: new Date('2026-12-01T00:00:00Z') },
    ]);
    const r = await service.buscar('surf');
    expect(r.total).toBe(2);
    expect(r.modalidades[0]).toEqual({
      tipo: 'modalidade',
      titulo: 'Surf',
      resumo: 'Festival de Verão · Itaúna',
      caminho: '/eventos/festival-de-verao/surf',
    });
    expect(r.noticias[0]).toMatchObject({ caminho: '/noticias/abertas', resumo: '01/12/2026 · Corra!' });
  });

  it('recusa termo curto ou longo demais sem ir ao banco', async () => {
    await expect(service.buscar(' a ')).rejects.toThrow(BadRequestException);
    await expect(service.buscar('x'.repeat(81))).rejects.toThrow(BadRequestException);
    await expect(service.buscar('a b c')).rejects.toThrow(BadRequestException);
    expect(prisma.evento.findMany).not.toHaveBeenCalled();
  });

  it('palavras: sem repetição (com ou sem acento), sem letras soltas, no máximo 5', () => {
    expect(palavrasDaBusca('Natação natacao e surf')).toEqual(['Natação', 'surf']);
    expect(palavrasDaBusca('aa bb cc dd ee ff gg')).toHaveLength(5);
    expect(normalizar('ÁGUA Aberta')).toBe('agua aberta');
  });

  it('quem tem a palavra no título vem primeiro', () => {
    const r = (titulo: string) => ({ tipo: 'noticia' as const, titulo, resumo: '', caminho: '/' });
    expect(ordenarPorTitulo([r('Festival abre'), r('Natação no mar'), r('Resultado')], ['natacao']).map((x) => x.titulo)).toEqual([
      'Natação no mar',
      'Festival abre',
      'Resultado',
    ]);
  });
});
