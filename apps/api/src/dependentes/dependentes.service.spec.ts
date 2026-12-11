import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { StorageService } from '../common/storage/storage.service';
import { PrismaService } from '../prisma/prisma.service';
import { DependentesService } from './dependentes.service';

describe('DependentesService', () => {
  let service: DependentesService;

  const RESPONSAVEL = 'resp-1';
  const CPF_RESPONSAVEL = '52998224725';
  const CPF_FILHO = '39053344705';

  const LINHA = {
    id: 'dep-1',
    responsavelId: RESPONSAVEL,
    nomeCompleto: 'Theo Costa',
    cpf: CPF_FILHO,
    dataNascimento: new Date('2016-05-20T00:00:00.000Z'),
    genero: null,
  };

  const mockPrisma = {
    user: { findUnique: jest.fn() },
    dependente: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    documentoPessoa: { findMany: jest.fn() },
    matricula: { findFirst: jest.fn().mockResolvedValue(null) },
    inscricao: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  const mockStorage = { excluirArquivos: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockPrisma.user.findUnique.mockResolvedValue({ cpf: CPF_RESPONSAVEL });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DependentesService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: StorageService, useValue: mockStorage },
      ],
    }).compile();
    service = module.get(DependentesService);
  });

  it('cria dependente com CPF só com dígitos', async () => {
    mockPrisma.dependente.create.mockResolvedValueOnce(LINHA);

    const res = await service.criar(RESPONSAVEL, {
      nomeCompleto: ' Theo  Costa ',
      cpf: '390.533.447-05',
      dataNascimento: '2016-05-20',
    });

    const { data } = mockPrisma.dependente.create.mock.calls[0][0];
    expect(data).toMatchObject({
      responsavelId: RESPONSAVEL,
      nomeCompleto: 'Theo Costa',
      cpf: CPF_FILHO,
    });
    expect(res).toEqual({
      id: 'dep-1',
      nomeCompleto: 'Theo Costa',
      cpf: CPF_FILHO,
      dataNascimento: '2016-05-20',
      genero: null,
    });
  });

  it('recusa CPF inválido', async () => {
    await expect(
      service.criar(RESPONSAVEL, {
        nomeCompleto: 'Theo Costa',
        cpf: '111.111.111-11',
        dataNascimento: '2016-05-20',
      }),
    ).rejects.toThrow(new BadRequestException('Informe um CPF válido.'));
    expect(mockPrisma.dependente.create).not.toHaveBeenCalled();
  });

  it('recusa o CPF do próprio responsável', async () => {
    await expect(
      service.criar(RESPONSAVEL, {
        nomeCompleto: 'Theo Costa',
        cpf: CPF_RESPONSAVEL,
        dataNascimento: '2016-05-20',
      }),
    ).rejects.toThrow(
      new BadRequestException('Este CPF é o seu. Cadastre outra pessoa.'),
    );
  });

  it('recusa CPF repetido do mesmo responsável (P2002 vira 400)', async () => {
    mockPrisma.dependente.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );

    await expect(
      service.criar(RESPONSAVEL, {
        nomeCompleto: 'Theo Costa',
        cpf: CPF_FILHO,
        dataNascimento: '2016-05-20',
      }),
    ).rejects.toThrow(
      new BadRequestException('Você já cadastrou um dependente com este CPF.'),
    );
  });

  it('recusa data de nascimento futura', async () => {
    await expect(
      service.criar(RESPONSAVEL, {
        nomeCompleto: 'Theo Costa',
        cpf: CPF_FILHO,
        dataNascimento: '2999-01-01',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(mockPrisma.dependente.create).not.toHaveBeenCalled();
  });

  it('recusa nome de uma palavra', async () => {
    await expect(
      service.criar(RESPONSAVEL, {
        nomeCompleto: 'Theo',
        cpf: CPF_FILHO,
        dataNascimento: '2016-05-20',
      }),
    ).rejects.toThrow(new BadRequestException('Informe nome e sobrenome.'));
  });

  it('listar só traz os dependentes do responsável logado', async () => {
    mockPrisma.dependente.findMany.mockResolvedValueOnce([LINHA]);

    const res = await service.listar(RESPONSAVEL);

    expect(mockPrisma.dependente.findMany.mock.calls[0][0]).toMatchObject({
      where: { responsavelId: RESPONSAVEL },
      orderBy: { nomeCompleto: 'asc' },
    });
    expect(res).toHaveLength(1);
  });

  it('atualizar dependente de outra pessoa responde 404', async () => {
    mockPrisma.dependente.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.atualizar('outra-pessoa', 'dep-1', { nomeCompleto: 'Novo Nome' }),
    ).rejects.toThrow(new NotFoundException('Dependente não encontrado.'));
    expect(mockPrisma.dependente.findFirst.mock.calls[0][0].where).toEqual({
      id: 'dep-1',
      responsavelId: 'outra-pessoa',
    });
    expect(mockPrisma.dependente.update).not.toHaveBeenCalled();
  });

  it('remover dependente de outra pessoa responde 404 e não apaga nada', async () => {
    mockPrisma.dependente.findFirst.mockResolvedValueOnce(null);

    await expect(service.remover('outra-pessoa', 'dep-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(mockPrisma.dependente.delete).not.toHaveBeenCalled();
    expect(mockStorage.excluirArquivos).not.toHaveBeenCalled();
  });

  it('remover apaga os documentos do dependente e os arquivos', async () => {
    mockPrisma.dependente.findFirst.mockResolvedValueOnce(LINHA);
    mockPrisma.documentoPessoa.findMany.mockResolvedValueOnce([
      { caminhoArquivo: 'a.pdf' },
      { caminhoArquivo: 'b.jpg' },
    ]);

    await service.remover(RESPONSAVEL, 'dep-1');

    expect(mockPrisma.dependente.delete).toHaveBeenCalledWith({
      where: { id: 'dep-1' },
    });
    expect(mockStorage.excluirArquivos).toHaveBeenCalledWith(['a.pdf', 'b.jpg']);
  });

  it('remover dependente com matrícula ativa responde 409 e não apaga nada', async () => {
    mockPrisma.dependente.findFirst.mockResolvedValueOnce(LINHA);
    mockPrisma.matricula.findFirst.mockResolvedValueOnce({ id: 'mat-1' });

    await expect(service.remover(RESPONSAVEL, 'dep-1')).rejects.toThrow(ConflictException);
    expect(mockPrisma.dependente.delete).not.toHaveBeenCalled();
  });

  it('remover dependente que está numa inscrição ativa do Festival responde 409 e não apaga nada', async () => {
    mockPrisma.dependente.findFirst.mockResolvedValueOnce(LINHA);
    mockPrisma.inscricao.findFirst.mockResolvedValueOnce({ id: 'insc-1' });

    await expect(service.remover(RESPONSAVEL, 'dep-1')).rejects.toThrow(ConflictException);
    expect(mockPrisma.dependente.delete).not.toHaveBeenCalled();
  });
});
