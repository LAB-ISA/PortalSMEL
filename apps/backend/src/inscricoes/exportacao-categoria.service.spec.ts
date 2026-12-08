import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  AdminRole,
  InscricaoStatus,
  PresencaStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ExportacaoCategoriaService,
  sanitizarCelulaCsv,
} from './exportacao-categoria.service';

describe('ExportacaoCategoriaService', () => {
  let service: ExportacaoCategoriaService;

  const mockPrisma = {
    categoria: {
      findUnique: jest.fn(),
    },
  };

  const gestorSurf = {
    id: 'gestor-surf',
    nome: 'Gestor Surf',
    email: 'gestor@email.com',
    role: AdminRole.GESTOR_MODALIDADE,
  };

  const categoriaMock = {
    id: 'cat-1',
    nome: 'Dupla Open',
    slug: 'volei-dupla-open',
    limiteVagas: 16,
    atletasMin: 2, atletasMax: 2,
    modalidade: {
      id: 'mod-1',
      nome: 'Vôlei de Praia',
      slug: 'volei-de-praia',
      local: 'Praia de Itaúna',
      dataResumo: '24/01',
      horarioResumo: '08:00h',
      coordenadorId: 'gestor-surf',
    },
    inscricoes: [
      {
        id: 'insc-fila',
        protocolo: 'FVS-2027-FILA',
        status: InscricaoStatus.LISTA_DE_ESPERA,
        presencaDia: PresencaStatus.PENDENTE,
        nomeEquipe: '+EquipeFormula',
        integrantes: [
          {
            ordem: 1,
            nomeCompleto: 'Maria Fila',
            cpf: '52998224725',
            dataNascimento: new Date('2000-05-10T00:00:00.000Z'),
            telefoneContato: '(22) 99999-0001',
            emailContato: 'maria@email.com',
            endereco: '=HYPERLINK("http://malicioso","Rua 1")',
            isMenorIdade: false,
            responsavelNome: null,
            responsavelCpf: null,
          },
        ],
      },
      {
        id: 'insc-conf',
        protocolo: 'FVS-2027-CONF',
        status: InscricaoStatus.CONFIRMADA,
        presencaDia: PresencaStatus.PRESENTE,
        nomeEquipe: 'Equipe "Saquarema"',
        integrantes: [
          {
            ordem: 1,
            nomeCompleto: 'Samuel',
            cpf: '12345678909',
            dataNascimento: new Date('2005-01-28T00:00:00.000Z'),
            telefoneContato: '(22) 99999-1234',
            emailContato: 'samuel@email.com',
            endereco: 'Rua das Flores, 120 - Centro, Saquarema',
            isMenorIdade: false,
            responsavelNome: null,
            responsavelCpf: null,
          },
        ],
      },
    ],
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExportacaoCategoriaService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ExportacaoCategoriaService>(
      ExportacaoCategoriaService,
    );
  });

  it('sanitiza células contra CSV Formula Injection (=, +, -, @, espaços + fórmula, tab e CR)', () => {
    expect(sanitizarCelulaCsv('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(sanitizarCelulaCsv('  =CMD()')).toBe('"\'  =CMD()"');
    expect(sanitizarCelulaCsv('+1+1')).toBe('"\'+1+1"');
    expect(sanitizarCelulaCsv('-2+3')).toBe('"\'-2+3"');
    expect(sanitizarCelulaCsv('@SUM(1,1)')).toBe('"\'@SUM(1,1)"');
    expect(sanitizarCelulaCsv('\t=1')).toBe('"\'\t=1"');
    expect(sanitizarCelulaCsv('Texto "com" aspas\nlinha2')).toBe(
      '"Texto ""com"" aspas linha2"',
    );
  });

  it('exporta CSV com BOM UTF-8, coluna Endereço, fórmulas neutralizadas e CONFIRMADA antes de LISTA_DE_ESPERA', async () => {
    mockPrisma.categoria.findUnique.mockResolvedValueOnce(categoriaMock);

    const res = await service.exportarCategoria(gestorSurf, 'cat-1', 'csv');

    expect(res.contentType).toBe('text/csv; charset=utf-8');
    expect(res.nomeArquivo).toBe('lista-volei-dupla-open.csv');

    const texto = res.buffer.toString('utf8');
    expect(texto.startsWith('\uFEFF')).toBe(true);
    const linhas = texto.slice(1).split('\r\n');
    expect(linhas).toHaveLength(3);
    expect(linhas[0]).toContain('"Endereço"');
    expect(linhas[1]).toContain('"FVS-2027-CONF"');
    expect(linhas[1]).toContain('"Equipe ""Saquarema"""');
    expect(linhas[1]).toContain('"Rua das Flores, 120 - Centro, Saquarema"');
    expect(linhas[2]).toContain('"FVS-2027-FILA"');
    expect(linhas[2]).toContain('"\'+EquipeFormula"');
    expect(linhas[2]).toContain('"\'=HYPERLINK(""http://malicioso"",""Rua 1"")"');
  });

  it('exporta PDF válido com confirmadas e lista de espera', async () => {
    mockPrisma.categoria.findUnique.mockResolvedValueOnce(categoriaMock);

    const res = await service.exportarCategoria(gestorSurf, 'cat-1', 'pdf');

    expect(res.contentType).toBe('application/pdf');
    expect(res.nomeArquivo).toBe('lista-volei-dupla-open.pdf');
    expect(res.buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  it('bloqueia exportação por gestor de outra modalidade e lança NotFoundException se categoria não existir', async () => {
    mockPrisma.categoria.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.exportarCategoria(gestorSurf, 'inexistente', 'csv'),
    ).rejects.toThrow(NotFoundException);

    mockPrisma.categoria.findUnique.mockResolvedValueOnce({
      ...categoriaMock,
      modalidade: { ...categoriaMock.modalidade, coordenadorId: 'outro' },
    });
    await expect(
      service.exportarCategoria(gestorSurf, 'cat-1', 'csv'),
    ).rejects.toThrow(ForbiddenException);
  });
});
