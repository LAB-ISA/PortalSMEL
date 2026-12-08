import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AdminRole, Genero, InscricaoStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AdminPainelService } from './admin-painel.service';
import { FilaEsperaService } from './fila-espera.service';
import { InscricaoEstadoService } from './inscricao-estado.service';

describe('AdminPainelService', () => {
  let service: AdminPainelService;

  const mockTx = {
    $queryRaw: jest.fn(),
    inscricao: {
      findUnique: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockPrisma = {
    evento: { findMany: jest.fn(), findUnique: jest.fn() },
    documentoPessoa: { count: jest.fn(), findMany: jest.fn() },
    inscricao: { findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn() },
    categoria: { findUnique: jest.fn() },
    $transaction: jest.fn((cb: (tx: typeof mockTx) => unknown) => cb(mockTx)),
  };

  const mockEstado = {
    registrar: jest.fn(),
    recalcular: jest.fn(),
  };

  const mockFila = {
    preencherVagas: jest.fn(),
    avisarPromovidos: jest.fn(),
  };

  const admin = {
    id: 'admin-1',
    nome: 'Carla',
    email: 'carla@email.com',
    role: AdminRole.ADMIN,
  };

  const gestor = {
    id: 'gestor-1',
    nome: 'João',
    email: 'joao@email.com',
    role: AdminRole.GESTOR_MODALIDADE,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminPainelService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: InscricaoEstadoService, useValue: mockEstado },
        { provide: FilaEsperaService, useValue: mockFila },
      ],
    }).compile();
    service = module.get(AdminPainelService);
  });

  it('obterPendenciasPorEvento agrega documentos pendentes e fila por evento', async () => {
    mockPrisma.evento.findMany.mockResolvedValueOnce([
      {
        slug: 'festival-de-verao-2027',
        destaque: true,
        modalidades: [
          {
            categorias: [
              {
                inscricoes: [
                  { status: InscricaoStatus.LISTA_ESPERA },
                  { status: InscricaoStatus.EM_ANALISE },
                ],
              },
            ],
          },
        ],
      },
    ]);
    mockPrisma.documentoPessoa.count.mockResolvedValueOnce(4);

    const res = await service.obterPendenciasPorEvento(admin);
    expect(res).toEqual([
      {
        eventoSlug: 'festival-de-verao-2027',
        documentosPendentes: 4,
        listaEspera: 1,
        inscricoesTotal: 2,
      },
    ]);
  });

  it('promoverDaFilaManual promove quando há vaga e avisa o responsável', async () => {
    mockPrisma.inscricao.findUnique.mockResolvedValueOnce({
      id: 'i1',
      categoriaId: 'cat-1',
      categoria: { modalidade: { coordenadorId: null } },
    });
    mockTx.inscricao.findUnique.mockResolvedValueOnce({
      id: 'i1',
      protocolo: 'FV-001',
      status: InscricaoStatus.LISTA_ESPERA,
      categoria: { id: 'cat-1', limiteVagas: 10 },
    });
    mockTx.inscricao.count.mockResolvedValueOnce(8);
    mockEstado.recalcular.mockResolvedValueOnce({
      novo: InscricaoStatus.PENDENTE_DOCUMENTOS,
    });

    const res = await service.promoverDaFilaManual(admin, 'i1');
    expect(res.status).toBe('pendente_documentos');
    expect(mockFila.avisarPromovidos).toHaveBeenCalledTimes(1);
  });

  it('promoverDaFilaManual retorna 409 se lotada, 403 se gestor errado e 400 se fora da fila', async () => {
    mockPrisma.inscricao.findUnique.mockResolvedValueOnce({
      id: 'i1',
      categoriaId: 'cat-1',
      categoria: { modalidade: { coordenadorId: 'outro' } },
    });
    await expect(service.promoverDaFilaManual(gestor, 'i1')).rejects.toThrow(
      ForbiddenException,
    );

    mockPrisma.inscricao.findUnique.mockResolvedValueOnce({
      id: 'i1',
      categoriaId: 'cat-1',
      categoria: { modalidade: { coordenadorId: null } },
    });
    mockTx.inscricao.findUnique.mockResolvedValueOnce({
      id: 'i1',
      protocolo: 'FV-001',
      status: InscricaoStatus.LISTA_ESPERA,
      categoria: { id: 'cat-1', limiteVagas: 10 },
    });
    mockTx.inscricao.count.mockResolvedValueOnce(10);
    await expect(service.promoverDaFilaManual(admin, 'i1')).rejects.toThrow(
      ConflictException,
    );

    mockPrisma.inscricao.findUnique.mockResolvedValueOnce({
      id: 'i2',
      categoriaId: 'cat-1',
      categoria: { modalidade: { coordenadorId: null } },
    });
    mockTx.inscricao.findUnique.mockResolvedValueOnce({
      id: 'i2',
      protocolo: 'FV-002',
      status: InscricaoStatus.CONFIRMADA,
      categoria: { id: 'cat-1', limiteVagas: 10 },
    });
    await expect(service.promoverDaFilaManual(admin, 'i2')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('obterRelatorioEvento agrega métricas reais e sanitiza CSV contra formula injection', async () => {
    mockPrisma.evento.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.obterRelatorioEvento(admin, 'inexistente', {}),
    ).rejects.toThrow(NotFoundException);

    mockPrisma.evento.findUnique.mockResolvedValueOnce({
      id: 'ev-1',
      slug: 'festival-de-verao-2027',
    });
    mockPrisma.inscricao.findMany.mockResolvedValueOnce([
      {
        status: InscricaoStatus.CONFIRMADA,
        createdAt: new Date('2026-12-01T12:00:00Z'),
        user: {
          dataNascimento: new Date('1996-03-14T00:00:00Z'),
          cidade: 'Saquarema',
          genero: Genero.FEMININO,
        },
        integrantes: [{ dataNascimento: new Date('1996-03-14T00:00:00Z') }],
        categoria: { genero: 'FEMININO', modalidade: { nome: 'Surf' } },
      },
    ]);

    const rel = await service.obterRelatorioEvento(
      admin,
      'festival-de-verao-2027',
      {},
    );
    expect(rel.totalInscricoes).toBe(1);
    expect(rel.confirmadas).toBe(1);
    expect(rel.moradoresSaquarema).toBe(1);

    mockPrisma.categoria.findUnique.mockResolvedValueOnce({
      id: 'cat-1',
      slug: 'surf-open',
      nome: 'Open',
      modalidade: { nome: 'Surf', coordenadorId: null },
      inscricoes: [
        {
          protocolo: 'FV-001',
          status: InscricaoStatus.CONFIRMADA,
          presencaDia: 'PENDENTE',
          nomeEquipe: '=CMD|calc',
          createdAt: new Date('2026-12-01T12:00:00Z'),
          user: {
            nomeCompleto: 'Marina Costa',
            email: 'marina@email.com',
            telefone: '22998765432',
            cidade: 'Saquarema',
          },
        },
      ],
    });
    const csv = await service.exportarCategoriaCsv(admin, 'cat-1');
    expect(csv.buffer.toString('utf8')).toContain(`"'=CMD|calc"`);
  });
});
