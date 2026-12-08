import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  AdminRole,
  InscricaoStatus,
  PresencaStatus,
} from '@prisma/client';
import { StorageService } from '../common/storage/storage.service';
import { PrismaService } from '../prisma/prisma.service';
import { AdminInscricoesService } from './admin-inscricoes.service';
import { FilaEsperaService } from './fila-espera.service';

describe('AdminInscricoesService', () => {
  let service: AdminInscricoesService;

  const mockTx = {
    $queryRaw: jest.fn(),
    inscricao: {
      findUnique: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    documentoInscricao: {
      deleteMany: jest.fn(),
    },
  };

  const mockPrisma = {
    modalidade: {
      findMany: jest.fn(),
    },
    inscricao: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(async (cb: (tx: typeof mockTx) => unknown) =>
      cb(mockTx),
    ),
  };

  const mockFilaEsperaService = {
    promoverProximos: jest.fn(),
  };

  const mockStorageService = {
    excluirArquivos: jest.fn(),
  };

  const adminGeral = {
    id: 'admin-1',
    nome: 'Admin',
    email: 'admin@email.com',
    role: AdminRole.ADMIN,
  };

  const gestorSurf = {
    id: 'gestor-surf',
    nome: 'Gestor Surf',
    email: 'gestor@email.com',
    role: AdminRole.GESTOR_MODALIDADE,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockTx.$queryRaw.mockResolvedValue([{ id: 'locked' }]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminInscricoesService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: FilaEsperaService, useValue: mockFilaEsperaService },
        { provide: StorageService, useValue: mockStorageService },
      ],
    }).compile();

    service = module.get<AdminInscricoesService>(AdminInscricoesService);
  });

  describe('obterResumoDashboard', () => {
    it('agrega vagas, status e pendências há +3 dias respeitando escopo do gestor', async () => {
      const quatroDiasAtras = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000);
      const umDiaAtras = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);

      mockPrisma.modalidade.findMany.mockResolvedValueOnce([
        {
          id: 'mod-1',
          categorias: [
            {
              id: 'cat-1',
              limiteVagas: 4,
              inscricoes: [
                {
                  status: InscricaoStatus.PENDENTE_DOCUMENTOS,
                  createdAt: quatroDiasAtras,
                },
                {
                  status: InscricaoStatus.PENDENTE_DOCUMENTOS,
                  createdAt: umDiaAtras,
                },
                {
                  status: InscricaoStatus.CONFIRMADA,
                  createdAt: quatroDiasAtras,
                },
                {
                  status: InscricaoStatus.LISTA_DE_ESPERA,
                  createdAt: umDiaAtras,
                },
              ],
            },
          ],
        },
      ]);

      const resumo = await service.obterResumoDashboard(gestorSurf);

      expect(mockPrisma.modalidade.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { coordenadorId: 'gestor-surf' },
        }),
      );
      expect(resumo.totalModalidades).toBe(1);
      expect(resumo.totalCategorias).toBe(1);
      expect(resumo.totalVagasOfertadas).toBe(4);
      expect(resumo.vagasOcupadas).toBe(3);
      expect(resumo.vagasDisponiveis).toBe(1);
      expect(resumo.pendenteDocumentosMaisDe3Dias).toBe(1);
      expect(resumo.porStatus.CONFIRMADA).toBe(1);
      expect(resumo.porStatus.LISTA_DE_ESPERA).toBe(1);
    });
  });

  describe('listarInscricoesAdmin', () => {
    it('oculta CANCELADA por padrão, calcula diasPendente e aplica filtro do gestor', async () => {
      const cincoDiasAtras = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
      mockPrisma.inscricao.findMany.mockResolvedValueOnce([
        {
          id: 'insc-1',
          protocolo: 'FVS-2027-AAAA',
          status: InscricaoStatus.PENDENTE_DOCUMENTOS,
          presencaDia: PresencaStatus.PENDENTE,
          representanteNaEquipe: true,
          representanteCpf: '12345678909',
          representanteTelefone: '(22) 99999-1234',
          nomeEquipe: null,
          motivoCancelamento: null,
          canceladaEm: null,
          createdAt: cincoDiasAtras,
          updatedAt: cincoDiasAtras,
          user: {
            id: 'user-1',
            nomeCompleto: 'Samuel',
            email: 'samuel@email.com',
            cpf: '12345678909',
          },
          categoria: {
            id: 'cat-1',
            nome: 'Individual',
            slug: 'surf-ind',
            atletasMin: 1, atletasMax: 1,
            limiteVagas: 16,
            exigeDeclaracaoCategoria: true,
            modalidade: { id: 'mod-1', nome: 'Surf', slug: 'surf' },
          },
          integrantes: [
            {
              id: 'int-1',
              ordem: 1,
              nomeCompleto: 'Samuel',
              cpf: '12345678909',
              dataNascimento: new Date('2005-01-28T00:00:00.000Z'),
              telefoneContato: '(22) 99999-1234',
              emailContato: 'samuel@email.com',
              endereco: 'Rua A, 10',
              isMenorIdade: false,
              responsavelNome: null,
              responsavelCpf: null,
            },
          ],
          documentos: [],
        },
      ]);

      const lista = await service.listarInscricoesAdmin(gestorSurf, {});

      expect(mockPrisma.inscricao.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { not: InscricaoStatus.CANCELADA },
            categoria: { modalidade: { coordenadorId: 'gestor-surf' } },
          }),
        }),
      );
      expect(lista[0].diasPendente).toBeGreaterThanOrEqual(5);
      expect(lista[0].requisitosDocumentais).toHaveLength(3);
    });
  });

  describe('cancelarPorAdmin', () => {
    it('cancela, exclui documentos no banco e disco pós-commit e promove 1º da fila quando houver capacidade real', async () => {
      mockPrisma.inscricao.findUnique.mockResolvedValueOnce({
        id: 'insc-1',
        categoriaId: 'cat-1',
        categoria: {
          modalidadeId: 'mod-1',
          modalidade: { coordenadorId: 'gestor-surf' },
        },
      });
      mockTx.inscricao.findUnique.mockResolvedValueOnce({
        id: 'insc-1',
        status: InscricaoStatus.CONFIRMADA,
        categoria: {
          id: 'cat-1',
          limiteVagas: 10,
          modalidade: { coordenadorId: 'gestor-surf' },
        },
        documentos: [{ caminhoArquivo: 'doc1.pdf' }],
      });
      mockTx.documentoInscricao.deleteMany.mockResolvedValueOnce({ count: 1 });
      mockTx.inscricao.update.mockResolvedValueOnce({
        id: 'insc-1',
        protocolo: 'FVS-2027-AAAA',
        status: InscricaoStatus.CANCELADA,
        motivoCancelamento: 'Desistência formal por telefone',
        canceladaEm: new Date(),
      });
      mockTx.inscricao.count.mockResolvedValueOnce(9); // 10 - 9 = 1 vaga real aberta
      mockFilaEsperaService.promoverProximos.mockResolvedValueOnce([
        {
          inscricaoId: 'insc-fila-1',
          protocolo: 'FVS-2027-FILA',
          novoStatus: InscricaoStatus.PENDENTE_DOCUMENTOS,
        },
      ]);

      const res = await service.cancelarPorAdmin(gestorSurf, 'insc-1', {
        motivo: 'Desistência formal por telefone',
      });

      expect(mockFilaEsperaService.promoverProximos).toHaveBeenCalledWith(
        mockTx,
        'cat-1',
        1,
      );
      expect(mockStorageService.excluirArquivos).toHaveBeenCalledWith([
        'doc1.pdf',
      ]);
      expect(res.inscricoesPromovidas).toHaveLength(1);
    });

    it('não promove fila quando categoria ainda excede limiteVagas após cancelamento', async () => {
      mockPrisma.inscricao.findUnique.mockResolvedValueOnce({
        id: 'insc-1',
        categoriaId: 'cat-1',
        categoria: {
          modalidadeId: 'mod-1',
          modalidade: { coordenadorId: null },
        },
      });
      mockTx.inscricao.findUnique.mockResolvedValueOnce({
        id: 'insc-1',
        status: InscricaoStatus.CONFIRMADA,
        categoria: {
          id: 'cat-1',
          limiteVagas: 8,
          modalidade: { coordenadorId: null },
        },
        documentos: [],
      });
      mockTx.documentoInscricao.deleteMany.mockResolvedValueOnce({ count: 0 });
      mockTx.inscricao.update.mockResolvedValueOnce({
        id: 'insc-1',
        protocolo: 'FVS-2027-AAAA',
        status: InscricaoStatus.CANCELADA,
        motivoCancelamento: 'Motivo administrativo válido',
        canceladaEm: new Date(),
      });
      mockTx.inscricao.count.mockResolvedValueOnce(9); // ainda 9 > 8

      const res = await service.cancelarPorAdmin(adminGeral, 'insc-1', {
        motivo: 'Motivo administrativo válido',
      });

      expect(mockFilaEsperaService.promoverProximos).not.toHaveBeenCalled();
      expect(res.inscricoesPromovidas).toEqual([]);
    });

    it('bloqueia cancelamento por gestor de outra modalidade', async () => {
      mockPrisma.inscricao.findUnique.mockResolvedValueOnce({
        id: 'insc-1',
        categoriaId: 'cat-1',
        categoria: {
          modalidadeId: 'mod-1',
          modalidade: { coordenadorId: 'outro-gestor' },
        },
      });

      await expect(
        service.cancelarPorAdmin(gestorSurf, 'insc-1', {
          motivo: 'Cancelamento indevido',
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('atualizarPresenca', () => {
    it('atualiza presencaDia e bloqueia inscrição cancelada ou inexistente', async () => {
      mockPrisma.inscricao.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.atualizarPresenca(adminGeral, 'nao-existe', {
          presencaDia: PresencaStatus.PRESENTE,
        }),
      ).rejects.toThrow(NotFoundException);

      mockPrisma.inscricao.findUnique.mockResolvedValueOnce({
        id: 'insc-1',
        status: InscricaoStatus.CANCELADA,
        categoria: { modalidade: { coordenadorId: 'gestor-surf' } },
      });
      await expect(
        service.atualizarPresenca(gestorSurf, 'insc-1', {
          presencaDia: PresencaStatus.FALTOU,
        }),
      ).rejects.toThrow(BadRequestException);

      mockPrisma.inscricao.findUnique.mockResolvedValueOnce({
        id: 'insc-1',
        status: InscricaoStatus.CONFIRMADA,
        categoria: { modalidade: { coordenadorId: 'gestor-surf' } },
      });
      mockPrisma.inscricao.update.mockResolvedValueOnce({
        id: 'insc-1',
        protocolo: 'FVS-2027-AAAA',
        status: InscricaoStatus.CONFIRMADA,
        presencaDia: PresencaStatus.PRESENTE,
      });

      const res = await service.atualizarPresenca(gestorSurf, 'insc-1', {
        presencaDia: PresencaStatus.PRESENTE,
      });
      expect(res.presencaDia).toBe(PresencaStatus.PRESENTE);
    });
  });
});
