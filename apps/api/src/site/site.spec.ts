import {
  ArgumentMetadata,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AdminRole } from '@prisma/client';
import { ADMIN_ROLES_KEY } from '../admin-auth/decorators/admin-roles.decorator';
import { criarExcecaoValidacaoPt } from '../common/pipes/validation-exception.factory';
import { ImagensPublicasService } from '../common/storage/imagens-publicas.service';
import { PrismaService } from '../prisma/prisma.service';
import { AdminSiteController } from './admin-site.controller';
import { SalvarRedesDto } from './dtos/salvar-redes.dto';
import { SiteController } from './site.controller';
import { SiteService } from './site.service';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: criarExcecaoValidacaoPt,
});
const validarRedes = (corpo: object) =>
  pipe.transform(corpo, { type: 'body', metatype: SalvarRedesDto } as ArgumentMetadata);

describe('SiteService', () => {
  const fotoCapa = {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    upsert: jest.fn(),
    delete: jest.fn(),
  };
  const configuracao = { findUnique: jest.fn(), upsert: jest.fn(), deleteMany: jest.fn() };
  const imagens = {
    url: jest.fn((n: string | null) => (n ? `/arquivos/publicos/${n}` : null)),
    salvar: jest.fn(),
    excluir: jest.fn(),
  };
  let service: SiteService;

  beforeEach(() => {
    jest.resetAllMocks();
    imagens.url.mockImplementation((n: string | null) => (n ? `/arquivos/publicos/${n}` : null));
    service = new SiteService(
      { fotoCapa, configuracao } as unknown as PrismaService,
      imagens as unknown as ImagensPublicasService,
    );
  });

  it('lista as fotos de capa com a URL pública', async () => {
    fotoCapa.findMany.mockResolvedValue([
      { chave: 'noticias', arquivo: 'a.webp', descricao: 'Praia' },
    ]);
    await expect(service.fotos()).resolves.toEqual([
      { chave: 'noticias', url: '/arquivos/publicos/a.webp', descricao: 'Praia' },
    ]);
  });

  it('chave de foto fora da lista dá 404 sem salvar nada', async () => {
    await expect(
      service.trocarFoto('home-falsa', { buffer: Buffer.from('x') }, 'Praia'),
    ).rejects.toThrow(new NotFoundException('Página não encontrada.'));
    expect(imagens.salvar).not.toHaveBeenCalled();
  });

  it('trocar a foto apaga a anterior', async () => {
    fotoCapa.findUnique.mockResolvedValue({ chave: 'noticias', arquivo: 'velha.webp' });
    imagens.salvar.mockResolvedValue('nova.webp');
    fotoCapa.upsert.mockResolvedValue({ chave: 'noticias', arquivo: 'nova.webp', descricao: 'Praia' });
    const foto = await service.trocarFoto('noticias', { buffer: Buffer.from('x') }, 'Praia');
    expect(imagens.excluir).toHaveBeenCalledWith('velha.webp');
    expect(foto.url).toBe('/arquivos/publicos/nova.webp');
  });

  it('remover a foto volta para a padrão e apaga o arquivo', async () => {
    fotoCapa.findUnique.mockResolvedValue({ chave: 'noticias', arquivo: 'velha.webp' });
    await service.removerFoto('noticias');
    expect(fotoCapa.delete).toHaveBeenCalledWith({ where: { chave: 'noticias' } });
    expect(imagens.excluir).toHaveBeenCalledWith('velha.webp');
  });

  it('redes sem configuração devolvem instagram null', async () => {
    configuracao.findUnique.mockResolvedValue(null);
    await expect(service.redes()).resolves.toEqual({ instagram: null });
  });

  it('salvar instagram grava a chave', async () => {
    await expect(service.salvarRedes({ instagram: 'esporte.saquarema' })).resolves.toEqual({
      instagram: 'esporte.saquarema',
    });
    expect(configuracao.upsert).toHaveBeenCalledWith({
      where: { chave: 'instagram' },
      create: { chave: 'instagram', valor: 'esporte.saquarema' },
      update: { valor: 'esporte.saquarema' },
    });
  });

  it.each([null, ''])('instagram %p apaga a configuração', async (valor) => {
    await expect(service.salvarRedes({ instagram: valor })).resolves.toEqual({ instagram: null });
    expect(configuracao.deleteMany).toHaveBeenCalledWith({ where: { chave: 'instagram' } });
    expect(configuracao.upsert).not.toHaveBeenCalled();
  });
});

describe('SalvarRedesDto', () => {
  it('aceita perfil e null', async () => {
    await expect(validarRedes({ instagram: 'esporte.saquarema' })).resolves.toBeDefined();
    await expect(validarRedes({ instagram: null })).resolves.toBeDefined();
  });

  it.each(['evil.com/x', '@perfil', 'https://instagram.com/x', 'a'.repeat(31)])(
    'recusa %p',
    async (instagram) => {
      await expect(validarRedes({ instagram })).rejects.toMatchObject({
        response: {
          message: expect.stringContaining(
            'O perfil só pode ter letras, números, ponto e sublinhado, até 30 caracteres.',
          ),
        },
      });
    },
  );
});

describe('Controllers do site', () => {
  it('o público não tem limite por IP', () => {
    expect(Reflect.getMetadata('THROTTLER:SKIPdefault', SiteController)).toBe(true);
  });

  it('o painel é só para ADMIN', () => {
    expect(new Reflector().get(ADMIN_ROLES_KEY, AdminSiteController)).toEqual([AdminRole.ADMIN]);
  });
});
