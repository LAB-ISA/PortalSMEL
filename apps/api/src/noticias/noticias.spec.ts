import {
  ArgumentMetadata,
  ConflictException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AdminRole, Prisma } from '@prisma/client';
import { ADMIN_ROLES_KEY } from '../admin-auth/decorators/admin-roles.decorator';
import { criarExcecaoValidacaoPt } from '../common/pipes/validation-exception.factory';
import { ImagensPublicasService } from '../common/storage/imagens-publicas.service';
import { PrismaService } from '../prisma/prisma.service';
import { AdminNoticiasController } from './admin-noticias.controller';
import { SalvarNoticiaDto } from './dtos/salvar-noticia.dto';
import { NoticiasController } from './noticias.controller';
import { dividirParagrafos } from './noticias.mapper';
import { NoticiasService } from './noticias.service';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: criarExcecaoValidacaoPt,
});

function validar(metatype: ArgumentMetadata['metatype'], corpo: object) {
  return pipe.transform(corpo, { type: 'body', metatype });
}

const noticiaRow = {
  id: 'n-1',
  slug: 'festival-abre-inscricoes',
  titulo: 'Festival abre inscrições',
  data: new Date('2026-11-20T00:00:00Z'),
  resumo: 'As inscrições do Festival de Verão estão abertas.',
  corpo: 'Primeiro parágrafo.\n\nSegundo parágrafo.',
  imagem: null,
  imagemDescricao: null,
  eventoId: 'e-1',
  publicada: true,
  evento: { slug: 'festival-de-verao-2027', publicado: true },
};

const corpoValido = {
  titulo: 'Festival abre inscrições',
  data: '2026-11-20',
  resumo: 'As inscrições do Festival de Verão estão abertas.',
  corpo: 'Um texto com mais de vinte caracteres para a notícia.',
  publicada: true,
};

describe('dividirParagrafos', () => {
  it('separa por linha em branco e descarta vazios', () => {
    expect(dividirParagrafos('um\n\n\ndois\n')).toEqual(['um', 'dois']);
  });
});

describe('NoticiasService', () => {
  const noticia = {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const evento = { findUnique: jest.fn() };
  const imagens = {
    url: jest.fn((n: string | null) => n),
    salvar: jest.fn(),
    excluir: jest.fn(),
  };
  let service: NoticiasService;

  beforeEach(() => {
    jest.resetAllMocks();
    imagens.url.mockImplementation((n: string | null) => n);
    service = new NoticiasService(
      { noticia, evento } as unknown as PrismaService,
      imagens as unknown as ImagensPublicasService,
    );
  });

  it('lista pública filtra publicadas e ordena da mais nova para a mais antiga', async () => {
    noticia.findMany.mockResolvedValue([noticiaRow]);
    const lista = await service.listar();
    const args = noticia.findMany.mock.calls[0][0];
    expect(args.where).toEqual({ publicada: true });
    expect(args.orderBy).toEqual([{ data: 'desc' }, { createdAt: 'desc' }]);
    expect(lista[0]).toMatchObject({
      slug: 'festival-abre-inscricoes',
      dataISO: '2026-11-20',
      paragrafos: ['Primeiro parágrafo.', 'Segundo parágrafo.'],
      eventoSlug: 'festival-de-verao-2027',
    });
  });

  it('esconde o eventoSlug quando o evento ligado não está publicado', async () => {
    noticia.findMany.mockResolvedValue([
      { ...noticiaRow, evento: { slug: 'rascunho', publicado: false } },
    ]);
    const [n] = await service.listar();
    expect(n.eventoSlug).toBeNull();
  });

  it('notícia despublicada pelo slug dá 404', async () => {
    noticia.findFirst.mockResolvedValue(null);
    await expect(service.buscar('rascunho')).rejects.toThrow(
      new NotFoundException('Notícia não encontrada.'),
    );
    expect(noticia.findFirst.mock.calls[0][0].where).toEqual({
      slug: 'rascunho',
      publicada: true,
    });
  });

  it('título repetido dá 409', async () => {
    noticia.findUnique.mockResolvedValue({ id: 'outra' });
    await expect(service.criar(corpoValido as SalvarNoticiaDto)).rejects.toThrow(
      new ConflictException('Já existe uma notícia com este título.'),
    );
    expect(noticia.create).not.toHaveBeenCalled();
  });

  it('título repetido detectado pelo banco (corrida) também dá 409', async () => {
    noticia.findUnique.mockResolvedValue(null);
    noticia.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    await expect(service.criar(corpoValido as SalvarNoticiaDto)).rejects.toThrow(
      ConflictException,
    );
  });

  it('cria com slug do título e data do dia', async () => {
    noticia.findUnique.mockResolvedValue(null);
    noticia.create.mockResolvedValue(noticiaRow);
    await service.criar(corpoValido as SalvarNoticiaDto);
    const data = noticia.create.mock.calls[0][0].data;
    expect(data.slug).toBe('festival-abre-inscricoes');
    expect(data.data).toEqual(new Date('2026-11-20T00:00:00Z'));
  });

  it('evento inexistente dá 404', async () => {
    noticia.findUnique.mockResolvedValue(null);
    evento.findUnique.mockResolvedValue(null);
    await expect(
      service.criar({ ...corpoValido, eventoId: 'nao-existe' } as SalvarNoticiaDto),
    ).rejects.toThrow(new NotFoundException('Evento não encontrado.'));
  });

  it('DELETE apaga a notícia e a imagem dela', async () => {
    noticia.findUnique.mockResolvedValue({ id: 'n-1', imagem: 'foto.webp' });
    noticia.delete.mockResolvedValue({});
    await service.remover('n-1');
    expect(noticia.delete).toHaveBeenCalledWith({ where: { id: 'n-1' } });
    expect(imagens.excluir).toHaveBeenCalledWith('foto.webp');
  });

  it('DELETE de notícia inexistente dá 404', async () => {
    noticia.findUnique.mockResolvedValue(null);
    await expect(service.remover('x')).rejects.toThrow(NotFoundException);
  });
});

describe('SalvarNoticiaDto', () => {
  it('aceita o corpo válido', async () => {
    await expect(validar(SalvarNoticiaDto, corpoValido)).resolves.toBeDefined();
  });

  it.each([
    ['título curto', { titulo: 'Oi' }],
    ['resumo curto', { resumo: 'curto' }],
    ['corpo curto', { corpo: 'pouco texto' }],
    ['data fora do formato', { data: '20/11/2026' }],
    ['campo de fora (slug)', { slug: 'x' }],
  ])('recusa %s', async (_nome, extra) => {
    await expect(
      validar(SalvarNoticiaDto, { ...corpoValido, ...extra }),
    ).rejects.toBeDefined();
  });
});

describe('Controllers de notícias', () => {
  it('o público não tem limite por IP', () => {
    expect(Reflect.getMetadata('THROTTLER:SKIPdefault', NoticiasController)).toBe(true);
  });

  it('o painel é só para ADMIN', () => {
    const papeis = new Reflector().get(ADMIN_ROLES_KEY, AdminNoticiasController);
    expect(papeis).toEqual([AdminRole.ADMIN]);
  });
});
