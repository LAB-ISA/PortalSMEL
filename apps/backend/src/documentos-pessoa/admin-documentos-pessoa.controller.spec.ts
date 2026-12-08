import { StreamableFile } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AdminRole } from '@prisma/client';
import { Response } from 'express';
import { Readable } from 'stream';
import { AdminDocumentosPessoaController } from './admin-documentos-pessoa.controller';
import { DocumentosPessoaService } from './documentos-pessoa.service';

describe('AdminDocumentosPessoaController', () => {
  let controller: AdminDocumentosPessoaController;

  const mockService = {
    listarParaAdmin: jest.fn(),
    obterArquivoParaAdmin: jest.fn(),
    avaliarPorAdmin: jest.fn(),
  };

  const admin = {
    id: 'admin-1',
    nome: 'Carla',
    email: 'carla@email.com',
    role: AdminRole.ADMIN,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminDocumentosPessoaController],
      providers: [{ provide: DocumentosPessoaService, useValue: mockService }],
    }).compile();
    controller = module.get(AdminDocumentosPessoaController);
  });

  it('delega listagem, download seguro e avaliação', async () => {
    mockService.listarParaAdmin.mockResolvedValueOnce([{ id: 'doc-1' }]);
    mockService.avaliarPorAdmin.mockResolvedValueOnce({
      id: 'doc-1',
      status: 'APROVADO',
    });
    mockService.obterArquivoParaAdmin.mockResolvedValueOnce({
      stream: Readable.from(Buffer.from('pdf')),
      mimeType: 'application/pdf',
      nomeArquivo: 'rg.pdf',
    });

    await expect(controller.listar(admin)).resolves.toEqual([{ id: 'doc-1' }]);
    await expect(
      controller.avaliar(admin, 'doc-1', { status: 'APROVADO' }),
    ).resolves.toEqual({ id: 'doc-1', status: 'APROVADO' });

    const setHeader = jest.fn();
    const res = { setHeader } as unknown as Response;
    const arquivo = await controller.baixar(admin, 'doc-1', res);

    expect(arquivo).toBeInstanceOf(StreamableFile);
    expect(setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
    expect(setHeader).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
  });
});
