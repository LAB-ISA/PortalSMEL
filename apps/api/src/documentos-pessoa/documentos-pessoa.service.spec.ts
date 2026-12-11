import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { StorageService } from '../common/storage/storage.service';
import { DependentesService } from '../dependentes/dependentes.service';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentosPessoaService } from './documentos-pessoa.service';

describe('DocumentosPessoaService', () => {
  let service: DocumentosPessoaService;

  const USUARIO = 'user-1';
  const TIPO_RG = {
    id: 'tipo-rg',
    slug: 'identidade',
    nome: 'Documento de identidade (RG ou CNH)',
    descricao: null,
    reaproveitavel: true,
    ativo: true,
  };
  const TIPO_TERMO = { ...TIPO_RG, id: 'tipo-termo', slug: 'termo-menor', reaproveitavel: false };
  const ARQUIVO = { buffer: Buffer.from('%PDF-1.4 x'), originalname: 'rg marina.pdf' };
  const SALVO = { caminhoArquivo: 'novo.pdf', mimeType: 'application/pdf', tamanhoBytes: 10 };
  const DOC = {
    id: 'doc-1',
    tipo: { slug: 'identidade' },
    nomeArquivo: 'rg marina.pdf',
    createdAt: new Date('2026-12-07T12:00:00.000Z'),
    updatedAt: new Date('2026-12-07T12:00:00.000Z'),
    status: 'EM_ANALISE',
    motivoRecusa: null,
  };

  const mockPrisma = {
    user: { findUnique: jest.fn() },
    dependente: { findMany: jest.fn() },
    tipoDocumento: { findMany: jest.fn(), findFirst: jest.fn() },
    documentoPessoa: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      upsert: jest.fn(),
    },
  };
  const mockStorage = {
    salvarArquivo: jest.fn(),
    excluirArquivos: jest.fn(),
    abrirStreamLeitura: jest.fn(),
    getMaxUploadBytes: jest.fn(() => 10_485_760),
  };
  const mockDependentes = { buscarDoResponsavel: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockStorage.salvarArquivo.mockResolvedValue(SALVO);
    mockPrisma.documentoPessoa.upsert.mockResolvedValue(DOC);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentosPessoaService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: StorageService, useValue: mockStorage },
        { provide: DependentesService, useValue: mockDependentes },
      ],
    }).compile();
    service = module.get(DocumentosPessoaService);
  });

  it('listar traz tipos reaproveitáveis e uma entrada por pessoa, titular primeiro', async () => {
    mockPrisma.tipoDocumento.findMany.mockResolvedValueOnce([TIPO_RG]);
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: USUARIO, nomeCompleto: 'Marina Costa' });
    mockPrisma.dependente.findMany.mockResolvedValueOnce([{ id: 'dep-1', nomeCompleto: 'Theo Costa' }]);
    mockPrisma.documentoPessoa.findMany.mockResolvedValueOnce([
      { ...DOC, usuarioId: null, dependenteId: 'dep-1' },
      { ...DOC, id: 'doc-2', usuarioId: USUARIO, dependenteId: null },
    ]);

    const res = await service.listar(USUARIO);

    expect(mockPrisma.tipoDocumento.findMany.mock.calls[0][0]).toMatchObject({
      where: { ativo: true, reaproveitavel: true },
      orderBy: { ordem: 'asc' },
    });
    expect(res.tipos).toEqual([
      { id: 'tipo-rg', slug: 'identidade', nome: TIPO_RG.nome, descricao: null, reaproveitavel: true },
    ]);
    expect(res.limiteBytes).toBe(10_485_760);
    expect(res.pessoas.map((p) => p.pessoa)).toEqual([
      { tipo: 'titular', id: USUARIO, nome: 'Marina Costa' },
      { tipo: 'dependente', id: 'dep-1', nome: 'Theo Costa' },
    ]);
    expect(res.pessoas[0].documentos.map((d) => d.id)).toEqual(['doc-2']);
    expect(res.pessoas[1].documentos[0]).toEqual({
      id: 'doc-1',
      tipoSlug: 'identidade',
      nomeArquivo: 'rg marina.pdf',
      enviadoEm: '2026-12-07T12:00:00.000Z',
      status: 'EM_ANALISE',
      motivoRecusa: null,
    });
    // Só documentos do titular ou dos dependentes dele
    expect(mockPrisma.documentoPessoa.findMany.mock.calls[0][0].where).toEqual({
      OR: [{ usuarioId: USUARIO }, { dependente: { responsavelId: USUARIO } }],
      escopo: 'PERFIL',
    });
  });

  it('enviar do titular grava donoChave "U:<id>" com status EM_ANALISE', async () => {
    mockPrisma.tipoDocumento.findFirst.mockResolvedValueOnce(TIPO_RG);
    mockPrisma.documentoPessoa.findUnique.mockResolvedValueOnce(null);

    const res = await service.enviar(USUARIO, 'identidade', undefined, ARQUIVO);

    const args = mockPrisma.documentoPessoa.upsert.mock.calls[0][0];
    expect(args.where).toEqual({ donoChave_tipoId_escopo: { donoChave: 'U:user-1', tipoId: 'tipo-rg', escopo: 'PERFIL' } });
    expect(args.create).toMatchObject({
      donoChave: 'U:user-1',
      usuarioId: USUARIO,
      dependenteId: null,
      tipoId: 'tipo-rg',
      caminhoArquivo: 'novo.pdf',
      nomeArquivo: 'rg marina.pdf',
      status: 'EM_ANALISE',
    });
    expect(res.id).toBe('doc-1');
    expect(mockStorage.excluirArquivos).not.toHaveBeenCalled();
  });

  it('enviar avisa inscrições e matrículas (recálculo na hora), e falha delas não desfaz o envio', async () => {
    const ouvinte = jest.fn().mockResolvedValue(undefined);
    const quebrado = jest.fn().mockRejectedValue(new Error('banco fora'));
    service.aoEnviarDoPerfil(ouvinte);
    service.aoEnviarDoPerfil(quebrado);
    mockPrisma.tipoDocumento.findFirst.mockResolvedValueOnce(TIPO_RG);
    mockPrisma.documentoPessoa.findUnique.mockResolvedValueOnce(null);

    const res = await service.enviar(USUARIO, 'identidade', undefined, ARQUIVO);

    expect(ouvinte).toHaveBeenCalledWith('U:user-1');
    expect(quebrado).toHaveBeenCalledWith('U:user-1');
    expect(res.id).toBe('doc-1');
  });

  it('enviar para dependente confere o dono via buscarDoResponsavel', async () => {
    mockDependentes.buscarDoResponsavel.mockResolvedValueOnce({ id: 'dep-1' });
    mockPrisma.tipoDocumento.findFirst.mockResolvedValueOnce(TIPO_RG);
    mockPrisma.documentoPessoa.findUnique.mockResolvedValueOnce(null);

    await service.enviar(USUARIO, 'identidade', 'dep-1', ARQUIVO);

    expect(mockDependentes.buscarDoResponsavel).toHaveBeenCalledWith(USUARIO, 'dep-1');
    expect(mockPrisma.documentoPessoa.upsert.mock.calls[0][0].create).toMatchObject({
      donoChave: 'D:dep-1',
      usuarioId: null,
      dependenteId: 'dep-1',
    });
  });

  it('enviar para dependente de outra pessoa responde 404 e não salva arquivo', async () => {
    mockDependentes.buscarDoResponsavel.mockRejectedValueOnce(
      new NotFoundException('Dependente não encontrado.'),
    );

    await expect(service.enviar(USUARIO, 'identidade', 'dep-x', ARQUIVO)).rejects.toThrow(
      NotFoundException,
    );
    expect(mockStorage.salvarArquivo).not.toHaveBeenCalled();
    expect(mockPrisma.documentoPessoa.upsert).not.toHaveBeenCalled();
  });

  it('enviar tipo não reaproveitável responde 400', async () => {
    mockPrisma.tipoDocumento.findFirst.mockResolvedValueOnce(TIPO_TERMO);

    await expect(service.enviar(USUARIO, 'termo-menor', undefined, ARQUIVO)).rejects.toThrow(
      new BadRequestException('Este documento é enviado pela inscrição.'),
    );
    expect(mockStorage.salvarArquivo).not.toHaveBeenCalled();
  });

  it('enviar tipo inexistente responde 404', async () => {
    mockPrisma.tipoDocumento.findFirst.mockResolvedValueOnce(null);

    await expect(service.enviar(USUARIO, 'nao-existe', undefined, ARQUIVO)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('enviar sem arquivo responde 400', async () => {
    mockPrisma.tipoDocumento.findFirst.mockResolvedValueOnce(TIPO_RG);

    await expect(service.enviar(USUARIO, 'identidade', undefined, undefined)).rejects.toThrow(
      new BadRequestException('Selecione o arquivo do documento.'),
    );
  });

  it('reenviar substitui o documento, volta para EM_ANALISE e apaga o arquivo antigo', async () => {
    mockPrisma.tipoDocumento.findFirst.mockResolvedValueOnce(TIPO_RG);
    mockPrisma.documentoPessoa.findUnique.mockResolvedValueOnce({ caminhoArquivo: 'velho.pdf' });

    await service.enviar(USUARIO, 'identidade', undefined, ARQUIVO);

    const { update } = mockPrisma.documentoPessoa.upsert.mock.calls[0][0];
    expect(update).toMatchObject({
      caminhoArquivo: 'novo.pdf',
      status: 'EM_ANALISE',
      motivoRecusa: null,
      avaliadoPorId: null,
      avaliadoEm: null,
    });
    expect(mockStorage.excluirArquivos).toHaveBeenCalledWith(['velho.pdf']);
    // o antigo só sai depois do novo gravado
    expect(mockStorage.excluirArquivos.mock.invocationCallOrder[0]).toBeGreaterThan(
      mockPrisma.documentoPessoa.upsert.mock.invocationCallOrder[0],
    );
  });

  it('nomeArquivo tira caminho e caracteres estranhos', () => {
    expect(service.limparNomeArquivo('C:\\fotos\\../rg<script>.pdf', 'application/pdf')).toBe(
      'rg_script_.pdf',
    );
    expect(service.limparNomeArquivo('', 'image/png')).toBe('documento.png');
    expect(service.limparNomeArquivo('a'.repeat(300) + '.jpg', 'image/jpeg')).toHaveLength(150);
  });

  it('enviar corrige o nome que o multer entrega em latin1', async () => {
    mockPrisma.tipoDocumento.findFirst.mockResolvedValueOnce(TIPO_RG);
    mockPrisma.documentoPessoa.findUnique.mockResolvedValueOnce(null);
    const latin1 = Buffer.from('RG Cópia.pdf', 'utf8').toString('latin1');

    await service.enviar(USUARIO, 'identidade', undefined, { ...ARQUIVO, originalname: latin1 });

    expect(mockPrisma.documentoPessoa.upsert.mock.calls[0][0].create.nomeArquivo).toBe('RG Cópia.pdf');
  });

  it('abrir arquivo de documento de outra pessoa responde 404', async () => {
    mockPrisma.documentoPessoa.findFirst.mockResolvedValueOnce(null);

    await expect(service.abrirArquivo(USUARIO, 'doc-x')).rejects.toThrow(
      new NotFoundException('Documento não encontrado.'),
    );
    expect(mockPrisma.documentoPessoa.findFirst.mock.calls[0][0].where).toEqual({
      id: 'doc-x',
      OR: [{ usuarioId: USUARIO }, { dependente: { responsavelId: USUARIO } }],
    });
    expect(mockStorage.abrirStreamLeitura).not.toHaveBeenCalled();
  });

  it('abrir arquivo de documento do próprio dependente funciona', async () => {
    mockPrisma.documentoPessoa.findFirst.mockResolvedValueOnce({
      caminhoArquivo: 'a.pdf',
      mimeType: 'application/pdf',
      nomeArquivo: 'rg theo.pdf',
    });
    mockStorage.abrirStreamLeitura.mockReturnValueOnce('stream');

    await expect(service.abrirArquivo(USUARIO, 'doc-1')).resolves.toEqual({
      stream: 'stream',
      mimeType: 'application/pdf',
      nomeArquivo: 'rg theo.pdf',
    });
  });
});
