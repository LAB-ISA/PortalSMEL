import { StreamableFile } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AdminRole, PresencaStatus } from '@prisma/client';
import { Response } from 'express';
import { AdminInscricoesController } from './admin-inscricoes.controller';
import { AdminInscricoesService } from './admin-inscricoes.service';
import { ExportacaoCategoriaService } from './exportacao-categoria.service';

describe('AdminInscricoesController', () => {
  let controller: AdminInscricoesController;

  const mockAdminInscricoesService = {
    obterResumoDashboard: jest.fn(),
    listarInscricoesAdmin: jest.fn(),
    cancelarPorAdmin: jest.fn(),
    atualizarPresenca: jest.fn(),
  };

  const mockExportacaoService = {
    exportarCategoria: jest.fn(),
  };

  const admin = {
    id: 'admin-1',
    nome: 'Admin',
    email: 'admin@email.com',
    role: AdminRole.ADMIN,
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminInscricoesController],
      providers: [
        {
          provide: AdminInscricoesService,
          useValue: mockAdminInscricoesService,
        },
        {
          provide: ExportacaoCategoriaService,
          useValue: mockExportacaoService,
        },
      ],
    }).compile();

    controller = module.get<AdminInscricoesController>(AdminInscricoesController);
  });

  it('delega dashboard, listagem, cancelamento, presença e exportação com headers de segurança', async () => {
    mockAdminInscricoesService.obterResumoDashboard.mockResolvedValueOnce({
      totalModalidades: 12,
    });
    mockAdminInscricoesService.listarInscricoesAdmin.mockResolvedValueOnce([]);
    mockAdminInscricoesService.cancelarPorAdmin.mockResolvedValueOnce({
      id: 'i1',
      status: 'CANCELADA',
    });
    mockAdminInscricoesService.atualizarPresenca.mockResolvedValueOnce({
      id: 'i1',
      presencaDia: PresencaStatus.PRESENTE,
    });
    mockExportacaoService.exportarCategoria.mockResolvedValueOnce({
      buffer: Buffer.from('\uFEFFa;b'),
      contentType: 'text/csv; charset=utf-8',
      nomeArquivo: 'lista-cat.csv',
    });

    await expect(controller.resumoDashboard(admin)).resolves.toEqual({
      totalModalidades: 12,
    });
    await expect(controller.listarInscricoes(admin, {})).resolves.toEqual([]);
    await expect(
      controller.cancelarInscricao(admin, 'i1', {
        motivo: 'Cancelado pela organização',
      }),
    ).resolves.toEqual({ id: 'i1', status: 'CANCELADA' });
    await expect(
      controller.atualizarPresenca(admin, 'i1', {
        presencaDia: PresencaStatus.PRESENTE,
      }),
    ).resolves.toEqual({ id: 'i1', presencaDia: PresencaStatus.PRESENTE });

    const setHeader = jest.fn();
    const res = { setHeader } as unknown as Response;
    const arquivo = await controller.exportarCategoria(
      admin,
      'cat-1',
      { formato: 'csv' },
      res,
    );

    expect(arquivo).toBeInstanceOf(StreamableFile);
    expect(setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'text/csv; charset=utf-8',
    );
    expect(setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'attachment; filename="lista-cat.csv"',
    );
    expect(setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
    expect(setHeader).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
  });
});
