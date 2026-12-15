import {
  ArgumentMetadata,
  BadRequestException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { validarResultado, type Resultado } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { ADMIN_ROLES_KEY } from '../admin-auth/decorators/admin-roles.decorator';
import type { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { criarExcecaoValidacaoPt } from '../common/pipes/validation-exception.factory';
import { PrismaService } from '../prisma/prisma.service';
import { AdminResultadosController } from './admin-resultados.controller';
import { SalvarResultadoDto } from './dtos/salvar-resultado.dto';
import { ResultadosController } from './resultados.controller';
import { ResultadosService } from './resultados.service';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: criarExcecaoValidacaoPt,
});

const adminGeral = { id: 'a-1', role: AdminRole.ADMIN } as AuthenticatedAdmin;
const gestor = { id: 'g-1', role: AdminRole.GESTOR_MODALIDADE } as AuthenticatedAdmin;

const jogo = {
  id: 'j-1',
  rodada: 1,
  dataISO: '2026-07-10',
  horario: '19h',
  local: 'Ginásio',
  mandante: 'Tubarões',
  visitante: 'Gaivotas',
  golsMandante: 2,
  golsVisitante: 2,
  penaltis: { mandante: 4, visitante: 3 },
};

const corpoValido = {
  classificacao: [
    { posicao: 1, nome: 'Tubarões' },
    { posicao: 2, nome: 'Gaivotas' },
  ],
  grupos: null,
  mataMata: [{ nome: 'Final', jogos: [jogo] }],
  publicado: true,
};

const categoriaRow = {
  id: 'c-1',
  nome: 'Adulto masculino',
  modalidade: {
    slug: 'futsal',
    coordenadorId: 'g-1',
    evento: { slug: 'copa-de-futsal-2026' },
  },
};

describe('ResultadosService', () => {
  const resultado = { findMany: jest.fn(), upsert: jest.fn(), findUnique: jest.fn() };
  const categoria = { findUnique: jest.fn(), findMany: jest.fn() };
  const inscricao = { findMany: jest.fn() };
  let service: ResultadosService;

  beforeEach(() => {
    jest.resetAllMocks();
    inscricao.findMany.mockResolvedValue([]);
    service = new ResultadosService({ resultado, categoria, inscricao } as unknown as PrismaService);
  });

  const linha = (classificacao: unknown) => ({
    categoriaId: 'c-1',
    classificacao,
    grupos: null,
    mataMata: null,
    publicado: true,
    categoria: { ...categoriaRow, chaveamento: null },
  });

  it('salvar grava o inscricaoId de quem está entre os inscritos confirmados', async () => {
    categoria.findUnique.mockResolvedValue(categoriaRow);
    inscricao.findMany.mockResolvedValue([{ id: 'i-1', nomeEquipe: 'Tubarões', integrantes: [] }]);
    resultado.upsert.mockResolvedValue(linha([]));
    await service.salvar('c-1', corpoValido as SalvarResultadoDto, adminGeral);
    expect(resultado.upsert.mock.calls[0][0].update.classificacao).toEqual([
      { posicao: 1, nome: 'Tubarões', inscricaoId: 'i-1' },
      { posicao: 2, nome: 'Gaivotas' },
    ]);
  });

  it('salvar de novo mantém a ligação já gravada mesmo com a equipe renomeada depois', async () => {
    categoria.findUnique.mockResolvedValue(categoriaRow);
    resultado.findUnique.mockResolvedValue({ classificacao: [{ posicao: 1, nome: 'Tubarões', inscricaoId: 'i-1' }], grupos: null, mataMata: null });
    inscricao.findMany.mockResolvedValue([{ id: 'i-1', nomeEquipe: 'Tubarões FC', integrantes: [] }]);
    resultado.upsert.mockResolvedValue(linha([]));
    await service.salvar('c-1', corpoValido as SalvarResultadoDto, adminGeral);
    expect(resultado.upsert.mock.calls[0][0].update.classificacao[0]).toEqual({ posicao: 1, nome: 'Tubarões', inscricaoId: 'i-1' });
  });

  it('publicar o resultado da chave usa a ligação da chave (homônimos pelo nome único)', async () => {
    const estrutura = { grupos: [{ nome: 'A', participantes: ['pA', 'pB'], classificados: 0 }], mataMata: null };
    categoria.findUnique.mockResolvedValue({
      ...categoriaRow,
      chaveamento: {
        estrutura,
        participantes: [
          { id: 'pA', nome: 'Lucas Silva', inscricaoId: 'iA' },
          { id: 'pB', nome: 'Lucas Silva', inscricaoId: 'iB' },
        ],
      },
    });
    resultado.findUnique.mockResolvedValue({ classificacao: [], grupos: null, mataMata: null });
    inscricao.findMany.mockResolvedValue([
      { id: 'iA', nomeEquipe: null, integrantes: [{ nomeCompleto: 'Lucas Silva', ordem: 1 }] },
      { id: 'iB', nomeEquipe: null, integrantes: [{ nomeCompleto: 'Lucas Silva', ordem: 1 }] },
    ]);
    resultado.upsert.mockResolvedValue(linha([]));
    const corpo = { ...corpoValido, classificacao: [{ posicao: 1, nome: 'Lucas Silva (2)' }, { posicao: 2, nome: 'Lucas Silva' }] };
    await service.salvar('c-1', corpo as SalvarResultadoDto, adminGeral);
    expect(resultado.upsert.mock.calls[0][0].update.classificacao).toEqual([
      { posicao: 1, nome: 'Lucas Silva (2)', inscricaoId: 'iB' },
      { posicao: 2, nome: 'Lucas Silva', inscricaoId: 'iA' },
    ]);
  });

  it('inscritos do evento vêm de todas as categorias do alcance, mesmo sem resultado lançado', async () => {
    categoria.findMany.mockResolvedValue([{ id: 'c-1' }, { id: 'c-2' }]);
    inscricao.findMany.mockResolvedValue([{ categoriaId: 'c-2', nomeEquipe: 'Bacaxá FC', integrantes: [] }]);
    const r = await service.inscritosDoEvento('copa-de-futsal-2026', gestor);
    expect(categoria.findMany.mock.calls[0][0].where).toEqual({
      modalidade: { evento: { slug: 'copa-de-futsal-2026' }, coordenadorId: 'g-1' },
    });
    expect(r).toEqual({ 'c-2': ['Bacaxá FC'] });
  });

  it('o GET público nunca mostra inscricaoId nem ligado', async () => {
    resultado.findMany.mockResolvedValue([linha([{ posicao: 1, nome: 'Tubarões', inscricaoId: 'i-1' }])]);
    const [r] = await service.listar('copa-de-futsal-2026');
    expect(r.classificacao).toEqual([{ posicao: 1, nome: 'Tubarões' }]);
    expect(r).not.toHaveProperty('inscritos');
  });

  it('o GET do painel mostra ligado (sem o id) e os inscritos confirmados da categoria', async () => {
    resultado.findMany.mockResolvedValue([
      linha([
        { posicao: 1, nome: 'Tubarões', inscricaoId: 'i-1' },
        { posicao: 2, nome: 'Gaivotas' },
      ]),
    ]);
    inscricao.findMany.mockResolvedValue([
      { id: 'i-2', categoriaId: 'c-1', nomeEquipe: 'Tubarões', integrantes: [] },
      { id: 'i-1', categoriaId: 'c-1', nomeEquipe: null, integrantes: [{ nomeCompleto: 'Ana Souza', ordem: 1 }] },
    ]);
    const [r] = await service.listarAdmin('copa-de-futsal-2026', adminGeral);
    expect(r.classificacao).toEqual([
      { posicao: 1, nome: 'Tubarões', ligado: true },
      { posicao: 2, nome: 'Gaivotas', ligado: false },
    ]);
    expect(r.inscritos).toEqual(['Ana Souza', 'Tubarões']);
    expect(inscricao.findMany.mock.calls[0][0].where).toEqual({ categoriaId: { in: ['c-1'] }, status: 'CONFIRMADA' });
  });

  it('o GET público só traz resultados publicados de evento publicado e modalidade ativa', async () => {
    resultado.findMany.mockResolvedValue([]);
    await service.listar('copa-de-futsal-2026');
    expect(resultado.findMany.mock.calls[0][0].where).toEqual({
      publicado: true,
      categoria: {
        modalidade: {
          ativa: true,
          evento: { slug: 'copa-de-futsal-2026', publicado: true },
        },
      },
    });
  });

  it('o GET do painel filtra pelas modalidades do gestor', async () => {
    resultado.findMany.mockResolvedValue([]);
    await service.listarAdmin('copa-de-futsal-2026', gestor);
    expect(resultado.findMany.mock.calls[0][0].where).toEqual({
      categoria: {
        modalidade: { evento: { slug: 'copa-de-futsal-2026' }, coordenadorId: 'g-1' },
      },
    });
  });

  it('mesmo time duas vezes na classificação dá 400 com a mensagem do validarResultado', async () => {
    categoria.findUnique.mockResolvedValue(categoriaRow);
    const corpo = {
      ...corpoValido,
      classificacao: [
        { posicao: 1, nome: 'Tubarões' },
        { posicao: 2, nome: 'Tubarões' },
      ],
    };
    const esperadas = validarResultado({
      eventoSlug: 'copa-de-futsal-2026',
      modalidadeSlug: 'futsal',
      categoriaId: 'c-1',
      categoria: 'Adulto masculino',
      ...corpo,
    } as Resultado);
    expect(esperadas.length).toBeGreaterThan(0);

    const erro = await service
      .salvar('c-1', corpo as SalvarResultadoDto, adminGeral)
      .catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(BadRequestException);
    expect((erro as BadRequestException).getResponse()).toMatchObject({ message: esperadas });
    expect(resultado.upsert).not.toHaveBeenCalled();
  });

  it('jogo com pênaltis sem empate dá 400', async () => {
    categoria.findUnique.mockResolvedValue(categoriaRow);
    const corpo = {
      ...corpoValido,
      mataMata: [{ nome: 'Final', jogos: [{ ...jogo, golsMandante: 3, golsVisitante: 1 }] }],
    };
    await expect(
      service.salvar('c-1', corpo as SalvarResultadoDto, adminGeral),
    ).rejects.toThrow(BadRequestException);
    expect(resultado.upsert).not.toHaveBeenCalled();
  });

  it('resultado válido é salvo por upsert na categoria, com quem atualizou', async () => {
    categoria.findUnique.mockResolvedValue(categoriaRow);
    resultado.upsert.mockResolvedValue({
      categoriaId: 'c-1',
      classificacao: corpoValido.classificacao,
      grupos: null,
      mataMata: corpoValido.mataMata,
      publicado: true,
      categoria: categoriaRow,
    });
    const r = await service.salvar('c-1', corpoValido as SalvarResultadoDto, gestor);
    const args = resultado.upsert.mock.calls[0][0];
    expect(args.where).toEqual({ categoriaId: 'c-1' });
    expect(args.create).toMatchObject({ categoriaId: 'c-1', publicado: true, atualizadoPorId: 'g-1' });
    expect(args.update).toMatchObject({ publicado: true, atualizadoPorId: 'g-1' });
    expect(r).toMatchObject({
      eventoSlug: 'copa-de-futsal-2026',
      modalidadeSlug: 'futsal',
      categoria: 'Adulto masculino',
      publicado: true,
    });
  });

  it('gestor fora da modalidade recebe 404', async () => {
    categoria.findUnique.mockResolvedValue({
      ...categoriaRow,
      modalidade: { ...categoriaRow.modalidade, coordenadorId: 'outro' },
    });
    await expect(
      service.salvar('c-1', corpoValido as SalvarResultadoDto, gestor),
    ).rejects.toThrow(new NotFoundException('Categoria não encontrada.'));
    expect(resultado.upsert).not.toHaveBeenCalled();
  });
});

describe('SalvarResultadoDto', () => {
  const validar = (corpo: object) =>
    pipe.transform(corpo, { type: 'body', metatype: SalvarResultadoDto } as ArgumentMetadata);

  it('aceita o corpo válido', async () => {
    await expect(validar(corpoValido)).resolves.toBeDefined();
  });

  it('recusa classificação com posição que não é número', async () => {
    await expect(
      validar({ ...corpoValido, classificacao: [{ posicao: 'primeiro', nome: 'X' }] }),
    ).rejects.toBeDefined();
  });

  it('recusa campo de fora dentro do jogo', async () => {
    await expect(
      validar({
        ...corpoValido,
        mataMata: [{ nome: 'Final', jogos: [{ ...jogo, extra: 1 }] }],
      }),
    ).rejects.toBeDefined();
  });
});

describe('Controllers de resultados', () => {
  it('o público não tem limite por IP', () => {
    expect(Reflect.getMetadata('THROTTLER:SKIPdefault', ResultadosController)).toBe(true);
  });

  it('o painel aceita ADMIN e GESTOR_MODALIDADE', () => {
    const papeis = new Reflector().get(ADMIN_ROLES_KEY, AdminResultadosController);
    expect(papeis).toEqual([AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE]);
  });
});
