import { StreamableFile } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DocumentoTipo } from '@prisma/client';
import { Response } from 'express';
import { Readable } from 'stream';
import { DocumentosController } from './documentos.controller';
import { DocumentosService } from './documentos.service';
import { TermoMenorPdfService } from './termo-menor-pdf.service';

describe('DocumentosController', () => {
  let controller: DocumentosController;

  const mockDocumentosService = {
    enviarDocumento: jest.fn(),
    obterArquivoParaRepresentante: jest.fn(),
  };

  const mockTermoPdfService = {
    gerarModeloEmBranco: jest.fn(),
  };

  const user = {
    id: 'user-1',
    nomeCompleto: 'Samuel',
    cpf: '12345678909',
    email: 'samuel@email.com',
    dataNascimento: new Date('2005-01-28T00:00:00.000Z'),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [DocumentosController],
      providers: [
        { provide: DocumentosService, useValue: mockDocumentosService },
        { provide: TermoMenorPdfService, useValue: mockTermoPdfService },
      ],
    }).compile();

    controller = module.get<DocumentosController>(DocumentosController);
  });

  it('entrega PDF do Termo de Menor com cabeçalhos seguros', async () => {
    mockTermoPdfService.gerarModeloEmBranco.mockResolvedValueOnce(
      Buffer.from('%PDF-1.7'),
    );
    const setHeader = jest.fn();
    const res = { setHeader } as unknown as Response;

    const result = await controller.baixarModeloTermoMenor(res);

    expect(result).toBeInstanceOf(StreamableFile);
    expect(setHeader).toHaveBeenCalledWith('Content-Type', 'application/pdf');
    expect(setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
  });

  it('delega upload e entrega arquivo privado com nosniff e no-store', async () => {
    mockDocumentosService.enviarDocumento.mockResolvedValueOnce({
      documento: { id: 'doc-1' },
      statusInscricao: 'PENDENTE_ANALISE',
    });

    await controller.enviarDocumento(
      user,
      'insc-1',
      { alvoChave: 'REPRESENTANTE', tipo: DocumentoTipo.IDENTIDADE },
      { buffer: Buffer.from('%PDF-1.7') },
    );

    expect(mockDocumentosService.enviarDocumento).toHaveBeenCalledWith(
      'user-1',
      'insc-1',
      { alvoChave: 'REPRESENTANTE', tipo: DocumentoTipo.IDENTIDADE },
      Buffer.from('%PDF-1.7'),
    );

    mockDocumentosService.obterArquivoParaRepresentante.mockResolvedValueOnce({
      stream: Readable.from(['bin']),
      mimeType: 'image/png',
      nomeDownload: 'FVS-2027-AAAA-identidade.png',
    });
    const setHeader = jest.fn();
    const res = { setHeader } as unknown as Response;

    const stream = await controller.baixarMeuDocumento(
      user,
      'insc-1',
      'doc-1',
      res,
    );

    expect(stream).toBeInstanceOf(StreamableFile);
    expect(setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
    expect(setHeader).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
  });
});
