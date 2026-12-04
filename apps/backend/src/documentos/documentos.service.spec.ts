import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  AdminRole,
  DocumentoStatus,
  DocumentoTipo,
  InscricaoStatus,
} from '@prisma/client';
import { Readable } from 'stream';
import { StorageService } from '../common/storage/storage.service';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentosService } from './documentos.service';

describe('DocumentosService', () => {
  let service: DocumentosService;

  const mockTx = {
    $queryRaw: jest.fn(),
    inscricao: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    documentoInscricao: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockPrisma = {
    inscricao: {
      findUnique: jest.fn(),
    },
    documentoInscricao: {
      findUnique: jest.fn(),
    },
    $transaction: jest.fn(async (cb: (tx: typeof mockTx) => unknown) =>
      cb(mockTx),
    ),
  };

  const mockStorage = {
    salvarArquivo: jest.fn(),
    abrirStreamLeitura: jest.fn(),
    excluirArquivos: jest.fn(),
    getMaxUploadBytes: jest.fn(() => 1_048_576),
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
        DocumentosService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: StorageService, useValue: mockStorage },
      ],
    }).compile();

    service = module.get<DocumentosService>(DocumentosService);
  });

  describe('enviarDocumento', () => {
    const inscricaoBase = {
      id: 'insc-1',
      userId: 'user-1',
      status: InscricaoStatus.PENDENTE_DOCUMENTOS,
      representanteNaEquipe: true,
      categoria: { exigeDeclaracaoCategoria: false },
      integrantes: [{ id: 'int-1', isMenorIdade: false }],
    };

    it('salva documento do integrante com integranteId preenchido, recalcula status para PENDENTE_ANALISE e exclui arquivo antigo pós-commit', async () => {
      mockPrisma.inscricao.findUnique.mockResolvedValueOnce(inscricaoBase);
      mockStorage.salvarArquivo.mockResolvedValueOnce({
        caminhoArquivo: 'novo.pdf',
        mimeType: 'application/pdf',
        tamanhoBytes: 2048,
      });
      mockTx.inscricao.findUnique.mockResolvedValueOnce({
        ...inscricaoBase,
        documentos: [
          {
            id: 'doc-old',
            alvoChave: 'int-1',
            tipo: DocumentoTipo.IDENTIDADE,
            status: DocumentoStatus.RECUSADO,
            caminhoArquivo: 'antigo.jpg',
          },
          {
            id: 'doc-2',
            alvoChave: 'int-1',
            tipo: DocumentoTipo.COMPROVANTE_RESIDENCIA,
            status: DocumentoStatus.PENDENTE,
            caminhoArquivo: 'comp.jpg',
          },
        ],
      });
      mockTx.documentoInscricao.upsert.mockResolvedValueOnce({
        id: 'doc-old',
        inscricaoId: 'insc-1',
        integranteId: 'int-1',
        alvoChave: 'int-1',
        tipo: DocumentoTipo.IDENTIDADE,
        mimeType: 'application/pdf',
        tamanhoBytes: 2048,
        status: DocumentoStatus.PENDENTE,
        motivoRecusa: null,
        avaliadoPorId: null,
        avaliadoEm: null,
        updatedAt: new Date(),
      });
      mockTx.inscricao.update.mockResolvedValueOnce({});

      const res = await service.enviarDocumento(
        'user-1',
        'insc-1',
        { alvoChave: 'int-1', tipo: DocumentoTipo.IDENTIDADE },
        Buffer.from('%PDF-1.7'),
      );

      expect(mockTx.documentoInscricao.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({ integranteId: 'int-1' }),
          update: expect.objectContaining({
            integranteId: 'int-1',
            status: DocumentoStatus.PENDENTE,
            motivoRecusa: null,
          }),
        }),
      );
      expect(res.statusInscricao).toBe(InscricaoStatus.PENDENTE_ANALISE);
      expect(mockTx.inscricao.update).toHaveBeenCalledWith({
        where: { id: 'insc-1' },
        data: { status: InscricaoStatus.PENDENTE_ANALISE },
      });
      expect(mockStorage.excluirArquivos).toHaveBeenCalledWith(['antigo.jpg']);
    });

    it('define integranteId = null para REPRESENTANTE e mantém LISTA_DE_ESPERA sem furar fila', async () => {
      const inscricaoFila = {
        ...inscricaoBase,
        status: InscricaoStatus.LISTA_DE_ESPERA,
        representanteNaEquipe: false,
      };
      mockPrisma.inscricao.findUnique.mockResolvedValueOnce(inscricaoFila);
      mockStorage.salvarArquivo.mockResolvedValueOnce({
        caminhoArquivo: 'rep.jpg',
        mimeType: 'image/jpeg',
        tamanhoBytes: 1024,
      });
      mockTx.inscricao.findUnique.mockResolvedValueOnce({
        ...inscricaoFila,
        documentos: [],
      });
      mockTx.documentoInscricao.upsert.mockResolvedValueOnce({
        id: 'doc-rep',
        inscricaoId: 'insc-1',
        integranteId: null,
        alvoChave: 'REPRESENTANTE',
        tipo: DocumentoTipo.IDENTIDADE,
        mimeType: 'image/jpeg',
        tamanhoBytes: 1024,
        status: DocumentoStatus.PENDENTE,
        motivoRecusa: null,
        avaliadoPorId: null,
        avaliadoEm: null,
        updatedAt: new Date(),
      });

      const res = await service.enviarDocumento(
        'user-1',
        'insc-1',
        { alvoChave: 'REPRESENTANTE', tipo: DocumentoTipo.IDENTIDADE },
        Buffer.from([0xff, 0xd8, 0xff]),
      );

      expect(mockTx.documentoInscricao.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({ integranteId: null }),
        }),
      );
      expect(res.statusInscricao).toBe(InscricaoStatus.LISTA_DE_ESPERA);
      expect(mockTx.inscricao.update).not.toHaveBeenCalled();
    });

    it('exclui o arquivo recém-gravado do disco se a transação no banco falhar', async () => {
      mockPrisma.inscricao.findUnique.mockResolvedValueOnce(inscricaoBase);
      mockStorage.salvarArquivo.mockResolvedValueOnce({
        caminhoArquivo: 'orfao.pdf',
        mimeType: 'application/pdf',
        tamanhoBytes: 500,
      });
      mockPrisma.$transaction.mockRejectedValueOnce(new Error('DB crash'));

      await expect(
        service.enviarDocumento(
          'user-1',
          'insc-1',
          { alvoChave: 'int-1', tipo: DocumentoTipo.IDENTIDADE },
          Buffer.from('%PDF-1.7'),
        ),
      ).rejects.toThrow('DB crash');

      expect(mockStorage.excluirArquivos).toHaveBeenCalledWith(['orfao.pdf']);
    });

    it('bloqueia IDOR de outro representante e documento fora da matriz obrigatória', async () => {
      mockPrisma.inscricao.findUnique.mockResolvedValueOnce(inscricaoBase);

      await expect(
        service.enviarDocumento(
          'outro-user',
          'insc-1',
          { alvoChave: 'int-1', tipo: DocumentoTipo.IDENTIDADE },
          Buffer.from('%PDF-1.7'),
        ),
      ).rejects.toThrow(ForbiddenException);

      mockPrisma.inscricao.findUnique.mockResolvedValueOnce(inscricaoBase);

      await expect(
        service.enviarDocumento(
          'user-1',
          'insc-1',
          { alvoChave: 'int-1', tipo: DocumentoTipo.TERMO_MENOR },
          Buffer.from('%PDF-1.7'),
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('streaming e avaliação administrativa', () => {
    it('bloqueia acesso a arquivo por outro representante e por gestor de outra modalidade', async () => {
      mockPrisma.documentoInscricao.findUnique.mockResolvedValueOnce({
        id: 'doc-1',
        tipo: DocumentoTipo.IDENTIDADE,
        caminhoArquivo: 'a.pdf',
        mimeType: 'application/pdf',
        inscricao: { id: 'insc-1', userId: 'user-1', protocolo: 'FVS-2027-AAAA' },
      });

      await expect(
        service.obterArquivoParaRepresentante('user-invasor', 'insc-1', 'doc-1'),
      ).rejects.toThrow(ForbiddenException);

      mockPrisma.documentoInscricao.findUnique.mockResolvedValueOnce({
        id: 'doc-1',
        tipo: DocumentoTipo.IDENTIDADE,
        caminhoArquivo: 'a.pdf',
        mimeType: 'application/pdf',
        inscricao: {
          protocolo: 'FVS-2027-AAAA',
          categoria: { modalidade: { coordenadorId: 'outro-gestor' } },
        },
      });

      await expect(
        service.obterArquivoParaAdmin(gestorSurf, 'doc-1'),
      ).rejects.toThrow(ForbiddenException);

      const fakeStream = Readable.from(['ok']);
      mockPrisma.documentoInscricao.findUnique.mockResolvedValueOnce({
        id: 'doc-1',
        tipo: DocumentoTipo.IDENTIDADE,
        caminhoArquivo: 'a.pdf',
        mimeType: 'application/pdf',
        inscricao: {
          protocolo: 'FVS-2027-AAAA',
          categoria: { modalidade: { coordenadorId: 'gestor-surf' } },
        },
      });
      mockStorage.abrirStreamLeitura.mockReturnValueOnce(fakeStream);

      const streamRes = await service.obterArquivoParaAdmin(gestorSurf, 'doc-1');
      expect(streamRes.mimeType).toBe('application/pdf');
      expect(streamRes.nomeDownload).toBe('FVS-2027-AAAA-identidade.pdf');
    });

    it('exige motivoRecusa >= 5 caracteres ao recusar e confirma inscrição quando todos documentos forem aprovados', async () => {
      await expect(
        service.avaliarDocumento(adminGeral, 'doc-1', {
          status: DocumentoStatus.RECUSADO,
          motivoRecusa: '   ',
        }),
      ).rejects.toThrow(BadRequestException);

      mockPrisma.documentoInscricao.findUnique.mockResolvedValueOnce({
        id: 'doc-1',
        inscricaoId: 'insc-1',
        inscricao: {
          categoria: { modalidade: { coordenadorId: 'gestor-surf' } },
        },
      });
      mockTx.documentoInscricao.findUnique.mockResolvedValueOnce({
        id: 'doc-1',
        alvoChave: 'int-1',
        tipo: DocumentoTipo.IDENTIDADE,
        inscricao: {
          id: 'insc-1',
          status: InscricaoStatus.PENDENTE_ANALISE,
          representanteNaEquipe: true,
          categoria: {
            exigeDeclaracaoCategoria: false,
            modalidade: { coordenadorId: 'gestor-surf' },
          },
          integrantes: [{ id: 'int-1', isMenorIdade: false }],
          documentos: [
            {
              id: 'doc-1',
              alvoChave: 'int-1',
              tipo: DocumentoTipo.IDENTIDADE,
              status: DocumentoStatus.PENDENTE,
            },
            {
              id: 'doc-2',
              alvoChave: 'int-1',
              tipo: DocumentoTipo.COMPROVANTE_RESIDENCIA,
              status: DocumentoStatus.APROVADO,
            },
          ],
        },
      });
      mockTx.documentoInscricao.update.mockResolvedValueOnce({
        id: 'doc-1',
        inscricaoId: 'insc-1',
        integranteId: 'int-1',
        alvoChave: 'int-1',
        tipo: DocumentoTipo.IDENTIDADE,
        mimeType: 'application/pdf',
        tamanhoBytes: 1024,
        status: DocumentoStatus.APROVADO,
        motivoRecusa: null,
        avaliadoPorId: 'gestor-surf',
        avaliadoEm: new Date(),
        updatedAt: new Date(),
      });
      mockTx.inscricao.update.mockResolvedValueOnce({});

      const res = await service.avaliarDocumento(gestorSurf, 'doc-1', {
        status: DocumentoStatus.APROVADO,
      });

      expect(res.statusInscricao).toBe(InscricaoStatus.CONFIRMADA);
      expect(mockTx.inscricao.update).toHaveBeenCalledWith({
        where: { id: 'insc-1' },
        data: { status: InscricaoStatus.CONFIRMADA },
      });
    });

    it('lança NotFoundException ao avaliar documento inexistente', async () => {
      mockPrisma.documentoInscricao.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.avaliarDocumento(adminGeral, 'doc-inexistente', {
          status: DocumentoStatus.APROVADO,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
