import { StreamableFile } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AdminRole, DocumentoStatus } from '@prisma/client';
import { Response } from 'express';
import { Readable } from 'stream';
import { AdminDocumentosController } from './admin-documentos.controller';
import { DocumentosService } from './documentos.service';

describe('AdminDocumentosController', () => {
  let controller: AdminDocumentosController;

  const mockDocumentosService = {
    obterArquivoParaAdmin: jest.fn(),
    avaliarDocumento: jest.fn(),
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
      controllers: [AdminDocumentosController],
      providers: [
        { provide: DocumentosService, useValue: mockDocumentosService },
      ],
    }).compile();

    controller = module.get<AdminDocumentosController>(
      AdminDocumentosController,
    );
  });

  it('faz streaming do documento com nosniff e delega avaliação', async () => {
    mockDocumentosService.obterArquivoParaAdmin.mockResolvedValueOnce({
      stream: Readable.from(['pdf']),
      mimeType: 'application/pdf',
      nomeDownload: 'FVS-2027-AAAA-identidade.pdf',
    });
    const setHeader = jest.fn();
    const res = { setHeader } as unknown as Response;

    const file = await controller.baixarDocumentoAdmin(admin, 'doc-1', res);
    expect(file).toBeInstanceOf(StreamableFile);
    expect(setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
    expect(setHeader).toHaveBeenCalledWith('Cache-Control', 'private, no-store');

    mockDocumentosService.avaliarDocumento.mockResolvedValueOnce({
      documento: { id: 'doc-1', status: DocumentoStatus.APROVADO },
      statusInscricao: 'CONFIRMADA',
    });

    await expect(
      controller.avaliarDocumento(admin, 'doc-1', {
        status: DocumentoStatus.APROVADO,
      }),
    ).resolves.toEqual({
      documento: { id: 'doc-1', status: DocumentoStatus.APROVADO },
      statusInscricao: 'CONFIRMADA',
    });
  });
});
