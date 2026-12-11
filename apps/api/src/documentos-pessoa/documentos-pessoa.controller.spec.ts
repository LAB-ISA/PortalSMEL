import { Test, TestingModule } from '@nestjs/testing';
import { DocumentosPessoaController } from './documentos-pessoa.controller';
import { DocumentosPessoaService } from './documentos-pessoa.service';
import { TiposDocumentoController } from './tipos-documento.controller';

describe('DocumentosPessoaController e TiposDocumentoController', () => {
  let controller: DocumentosPessoaController;
  let tipos: TiposDocumentoController;
  const mockService = {
    listar: jest.fn(),
    listarTipos: jest.fn(),
    enviar: jest.fn(),
    abrirArquivo: jest.fn(),
  };
  const user = { id: 'user-1' } as never;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DocumentosPessoaController, TiposDocumentoController],
      providers: [{ provide: DocumentosPessoaService, useValue: mockService }],
    }).compile();
    controller = module.get(DocumentosPessoaController);
    tipos = module.get(TiposDocumentoController);
  });

  it('listar e enviar usam o id de quem está logado', async () => {
    const arquivo = { buffer: Buffer.from('x'), originalname: 'rg.pdf' };
    await controller.listar(user);
    await controller.enviar(user, 'identidade', { dependenteId: 'dep-1' }, arquivo);

    expect(mockService.listar).toHaveBeenCalledWith('user-1');
    expect(mockService.enviar).toHaveBeenCalledWith('user-1', 'identidade', 'dep-1', arquivo);
  });

  it('arquivo sai com cabeçalhos de segurança', async () => {
    mockService.abrirArquivo.mockResolvedValueOnce({
      stream: { pipe: jest.fn() },
      mimeType: 'application/pdf',
      nomeArquivo: 'rg theo.pdf',
    });
    const res = { setHeader: jest.fn() };

    await controller.baixar(user, 'doc-1', res as never);

    expect(mockService.abrirArquivo).toHaveBeenCalledWith('user-1', 'doc-1');
    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/pdf');
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      `inline; filename="rg theo.pdf"; filename*=UTF-8''rg%20theo.pdf`,
    );
    expect(res.setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
  });

  it('tipos de documento é público e delega ao serviço', async () => {
    mockService.listarTipos.mockResolvedValueOnce([]);
    await expect(tipos.listar()).resolves.toEqual([]);
  });
});
