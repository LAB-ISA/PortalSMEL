import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AdminRole, Genero, InscricaoStatus } from '@prisma/client';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { AdminPainelService, quaseLotada } from './admin-painel.service';
import { FilaEsperaService } from './fila-espera.service';
import { InscricaoEstadoService } from './inscricao-estado.service';
import { InscricoesService } from './inscricoes.service';

describe('AdminPainelService', () => {
  let service: AdminPainelService;

  const mockTx = {
    $queryRaw: jest.fn(),
    inscricao: {
      findUnique: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockPrisma = {
    evento: { findMany: jest.fn(), findUnique: jest.fn() },
    documentoPessoa: { findMany: jest.fn() },
    inscricao: { findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn() },
    categoria: { findUnique: jest.fn() },
    $transaction: jest.fn((cb: (tx: typeof mockTx) => unknown) => cb(mockTx)),
  };

  const mockEstado = {
    carregar: jest.fn(),
    registrar: jest.fn(),
    recalcular: jest.fn(),
  };

  const mockInscricoes = {
    encerrar: jest.fn(),
  };

  const mockFila = {
    preencherVagas: jest.fn(),
    avisarPromovidos: jest.fn(),
  };

  const mockMail = {
    avisar: jest.fn(),
  };

  const admin = {
    id: 'admin-1',
    nome: 'Carla',
    email: 'carla@email.com',
    role: AdminRole.ADMIN,
  };

  const gestor = {
    id: 'gestor-1',
    nome: 'João',
    email: 'joao@email.com',
    role: AdminRole.GESTOR_MODALIDADE,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminPainelService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: InscricaoEstadoService, useValue: mockEstado },
        { provide: InscricoesService, useValue: mockInscricoes },
        { provide: FilaEsperaService, useValue: mockFila },
        { provide: MailService, useValue: mockMail },
      ],
    }).compile();
    service = module.get(AdminPainelService);
  });

  it('obterPendenciasPorEvento conta documentos pendentes reais por evento inclusive para GESTOR_MODALIDADE', async () => {
    mockPrisma.evento.findMany.mockResolvedValueOnce([
      {
        slug: 'festival-de-verao-2027',
        modalidades: [
          {
            categorias: [
              {
                inscricoes: [
                  {
                    id: 'insc-1',
                    status: InscricaoStatus.LISTA_ESPERA,
                    integrantes: [{ userId: 'u-1', dependenteId: null, cpf: '111' }],
                  },
                  {
                    id: 'insc-2',
                    status: InscricaoStatus.EM_ANALISE,
                    integrantes: [{ userId: null, dependenteId: null, cpf: '222' }],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        slug: 'corrida-inverno',
        modalidades: [
          {
            categorias: [
              {
                inscricoes: [
                  {
                    id: 'insc-3',
                    status: InscricaoStatus.EM_ANALISE,
                    integrantes: [{ userId: 'u-3', dependenteId: null, cpf: '333' }],
                  },
                ],
              },
            ],
          },
        ],
      },
    ]);
    mockPrisma.documentoPessoa.findMany.mockResolvedValueOnce([
      { donoChave: 'U:u-1', escopo: 'PERFIL' },
      { donoChave: 'C:222', escopo: 'insc-2' },
      { donoChave: 'U:u-3', escopo: 'PERFIL' },
    ]);

    const res = await service.obterPendenciasPorEvento(gestor);
    expect(res).toMatchObject([
      {
        eventoSlug: 'festival-de-verao-2027',
        documentosPendentes: 2,
        listaEspera: 1,
        inscricoesTotal: 2,
      },
      {
        eventoSlug: 'corrida-inverno',
        documentosPendentes: 1,
        listaEspera: 0,
        inscricoesTotal: 1,
      },
    ]);
  });

  it('obterPendenciasPorEvento conta convocações e prazos que vencem em 24 h e as categorias quase lotadas', async () => {
    const agora = new Date('2027-01-10T12:00:00Z');
    jest.useFakeTimers({ now: agora, doNotFake: ['nextTick', 'setImmediate'] });
    const horas = (h: number) => new Date(agora.getTime() + h * 3600_000);
    const insc = (id: string, status: InscricaoStatus, extra: Record<string, unknown> = {}) => ({
      id,
      status,
      prazoEm: null,
      filaConfirmarAte: null,
      integrantes: [],
      ...extra,
    });
    mockPrisma.evento.findMany.mockResolvedValueOnce([
      {
        slug: 'festival-de-verao-2027',
        modalidades: [
          {
            nome: 'Surf',
            slug: 'surf',
            categorias: [
              {
                id: 'cat-quase',
                nome: 'Open',
                limiteVagas: 11,
                inscricoes: [
                  ...Array.from({ length: 7 }, (_, n) => insc(`c-${n}`, InscricaoStatus.CONFIRMADA)),
                  insc('p-1', InscricaoStatus.PENDENTE_DOCUMENTOS, { prazoEm: horas(5) }),
                  insc('p-2', InscricaoStatus.PENDENTE_DOCUMENTOS, { prazoEm: horas(30) }),
                  insc('f-1', InscricaoStatus.AGUARDANDO_EQUIPE, { filaConfirmarAte: horas(20) }),
                  insc('e-1', InscricaoStatus.LISTA_ESPERA),
                ],
              },
              {
                id: 'cat-lotada',
                nome: 'Longboard',
                limiteVagas: 1,
                inscricoes: [insc('l-1', InscricaoStatus.CONFIRMADA)],
              },
              {
                id: 'cat-folgada',
                nome: 'Bodyboard',
                limiteVagas: 30,
                inscricoes: [insc('b-1', InscricaoStatus.EM_ANALISE, { filaConfirmarAte: horas(40) })],
              },
            ],
          },
        ],
      },
    ]);
    mockPrisma.documentoPessoa.findMany.mockResolvedValueOnce([]);

    try {
      const [res] = await service.obterPendenciasPorEvento({ id: 'a-1', role: AdminRole.ADMIN } as never);
      expect(res).toMatchObject({
        prazosVencendo: 1,
        filaVencendo: 1,
        categoriasQuaseLotadas: [{ categoriaId: 'cat-quase', modalidade: 'Surf', modalidadeSlug: 'surf', categoria: 'Open', vagas: 11, ocupadas: 10 }],
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('cancelarPorAdmin chama inscricoes.encerrar (limpando tokens), promove fila e envia e-mail ao responsável', async () => {
    mockPrisma.inscricao.findUnique.mockResolvedValueOnce({
      id: 'i-1',
      categoriaId: 'cat-1',
      categoria: { modalidade: { coordenadorId: null } },
    });
    mockEstado.carregar.mockResolvedValueOnce({
      id: 'i-1',
      protocolo: 'FV27-CANCEL',
      status: InscricaoStatus.CONFIRMADA,
      categoriaId: 'cat-1',
      user: { email: 'atleta@test.com', nomeCompleto: 'Marina' },
      categoria: {
        nome: 'Open',
        modalidade: { nome: 'Surf', evento: {}, documentos: [] },
      },
    });
    mockFila.preencherVagas.mockResolvedValueOnce([
      {
        inscricaoId: 'i-2',
        protocolo: 'FV27-FILA01',
        novoStatus: InscricaoStatus.EM_ANALISE,
      },
    ]);

    const res = await service.cancelarPorAdmin(admin, 'i-1', {
      motivo: 'Solicitação do participante',
    });

    expect(mockInscricoes.encerrar).toHaveBeenCalledWith(
      mockTx,
      'i-1',
      'Cancelada pela organização: Solicitação do participante',
      expect.any(Date),
    );
    expect(mockMail.avisar).toHaveBeenCalledWith(
      expect.objectContaining({
        para: 'atleta@test.com',
        assunto: 'Inscrição cancelada pela organização',
      }),
    );
    expect(mockFila.avisarPromovidos).toHaveBeenCalledTimes(1);
    expect(res.status).toBe('cancelada');
  });

  it('listarInscricoesAdmin devolve o CPF mascarado de cada atleta (busca do check-in) e null quando falta', async () => {
    mockPrisma.inscricao.findMany.mockResolvedValueOnce([
      {
        id: 'i-1',
        protocolo: 'FV-2027-000001',
        status: InscricaoStatus.CONFIRMADA,
        presencaDia: 'PENDENTE',
        nomeEquipe: null,
        representanteNaEquipe: true,
        motivoCancelamento: null,
        prazoEm: null,
        filaConfirmarAte: null,
        createdAt: new Date('2026-12-01T12:00:00Z'),
        user: { nomeCompleto: 'Marina Costa', email: 'marina@email.com' },
        integrantes: [
          {
            id: 'm-1',
            nomeCompleto: 'Marina Costa',
            situacao: 'CONFIRMADO',
            ehResponsavel: true,
            userId: 'u-1',
            dependenteId: null,
            cpf: '11122233344',
            dataNascimento: new Date('1996-03-14T00:00:00Z'),
          },
          {
            id: 'm-2',
            nomeCompleto: 'Theo Costa',
            situacao: 'CONFIRMADO',
            ehResponsavel: false,
            userId: null,
            dependenteId: 'd-1',
            cpf: null,
            responsavelCpf: '55566677788',
            dataNascimento: new Date('2015-05-10T00:00:00Z'),
          },
        ],
        categoria: {
          id: 'cat-1',
          nome: 'Open',
          modalidade: { slug: 'surf', nome: 'Surf', documentos: [] },
        },
      },
    ]);
    mockPrisma.documentoPessoa.findMany.mockResolvedValueOnce([]);
    const [item] = await service.listarInscricoesAdmin(admin, { eventoSlug: 'festival' });
    // LGPD: o painel só vê os 6 dígitos do meio (bastam para a busca do check-in e para conferir o documento).
    expect(item.integrantes.map((m) => m.cpf)).toEqual(['***.222.333-**', null]);
    expect(item.integrantes[1].responsavelCpf).toBe('***.666.777-**');
  });

  it('atualizarPresenca só marca presença ou falta em inscrição confirmada', async () => {
    const linha = (status: InscricaoStatus) => ({
      id: 'i1',
      status,
      categoria: { modalidade: { coordenadorId: null } },
    });
    mockPrisma.inscricao.findUnique.mockResolvedValueOnce(linha(InscricaoStatus.LISTA_ESPERA));
    await expect(
      service.atualizarPresenca(admin, 'i1', { presencaDia: 'PRESENTE' } as never),
    ).rejects.toThrow(BadRequestException);
    expect(mockPrisma.inscricao.update).not.toHaveBeenCalled();

    mockPrisma.inscricao.findUnique.mockResolvedValueOnce(linha(InscricaoStatus.CONFIRMADA));
    mockPrisma.inscricao.update.mockResolvedValueOnce({
      id: 'i1',
      protocolo: 'FV-001',
      status: InscricaoStatus.CONFIRMADA,
      presencaDia: 'PRESENTE',
    });
    await expect(
      service.atualizarPresenca(admin, 'i1', { presencaDia: 'PRESENTE' } as never),
    ).resolves.toMatchObject({ presencaDia: 'PRESENTE' });
  });

  it('promoverDaFilaManual promove quando há vaga e avisa o responsável', async () => {
    mockPrisma.inscricao.findUnique.mockResolvedValueOnce({
      id: 'i1',
      categoriaId: 'cat-1',
      categoria: { modalidade: { coordenadorId: null } },
    });
    mockTx.inscricao.findUnique.mockResolvedValueOnce({
      id: 'i1',
      protocolo: 'FV-001',
      status: InscricaoStatus.LISTA_ESPERA,
      categoria: { id: 'cat-1', limiteVagas: 10 },
    });
    mockTx.inscricao.count.mockResolvedValueOnce(8);
    mockEstado.recalcular.mockResolvedValueOnce({
      novo: InscricaoStatus.PENDENTE_DOCUMENTOS,
    });

    const res = await service.promoverDaFilaManual(admin, 'i1');
    expect(res.status).toBe('pendente_documentos');
    expect(mockFila.avisarPromovidos).toHaveBeenCalledTimes(1);
  });

  it('promoverDaFilaManual retorna 409 se lotada, 403 se gestor errado e 400 se fora da fila', async () => {
    mockPrisma.inscricao.findUnique.mockResolvedValueOnce({
      id: 'i1',
      categoriaId: 'cat-1',
      categoria: { modalidade: { coordenadorId: 'outro' } },
    });
    await expect(service.promoverDaFilaManual(gestor, 'i1')).rejects.toThrow(
      ForbiddenException,
    );

    mockPrisma.inscricao.findUnique.mockResolvedValueOnce({
      id: 'i1',
      categoriaId: 'cat-1',
      categoria: { modalidade: { coordenadorId: null } },
    });
    mockTx.inscricao.findUnique.mockResolvedValueOnce({
      id: 'i1',
      protocolo: 'FV-001',
      status: InscricaoStatus.LISTA_ESPERA,
      categoria: { id: 'cat-1', limiteVagas: 10 },
    });
    mockTx.inscricao.count.mockResolvedValueOnce(10);
    await expect(service.promoverDaFilaManual(admin, 'i1')).rejects.toThrow(
      ConflictException,
    );

    mockPrisma.inscricao.findUnique.mockResolvedValueOnce({
      id: 'i2',
      categoriaId: 'cat-1',
      categoria: { modalidade: { coordenadorId: null } },
    });
    mockTx.inscricao.findUnique.mockResolvedValueOnce({
      id: 'i2',
      protocolo: 'FV-002',
      status: InscricaoStatus.CONFIRMADA,
      categoria: { id: 'cat-1', limiteVagas: 10 },
    });
    await expect(service.promoverDaFilaManual(admin, 'i2')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('obterRelatorioEvento usa integrantes reais (ex.: pai inscrevendo filho) e CSV exporta 1 linha por atleta sanitizada', async () => {
    mockPrisma.evento.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.obterRelatorioEvento(admin, 'inexistente', {}),
    ).rejects.toThrow(NotFoundException);

    mockPrisma.evento.findUnique.mockResolvedValueOnce({
      id: 'ev-1',
      slug: 'festival-de-verao-2027',
    });
    mockPrisma.inscricao.findMany.mockResolvedValueOnce([
      {
        status: InscricaoStatus.CONFIRMADA,
        createdAt: new Date('2026-12-01T12:00:00Z'),
        user: {
          // Pai de 42 anos que não compete
          dataNascimento: new Date('1984-03-14T00:00:00Z'),
          cidade: 'Saquarema',
          genero: Genero.MASCULINO,
        },
        integrantes: [
          {
            // Filha de 14 anos que realmente compete
            dataNascimento: new Date('2012-05-10T00:00:00Z'),
            user: null,
            dependente: { genero: Genero.FEMININO },
          },
        ],
        categoria: { genero: 'FEMININO', modalidade: { nome: 'Surf' } },
      },
    ]);

    const rel = await service.obterRelatorioEvento(
      admin,
      'festival-de-verao-2027',
      {},
    );
    expect(rel.totalInscricoes).toBe(1);
    expect(rel.menores).toBe(1);
    expect(rel.faixasEtarias.find((f) => f.faixa === 'Menores (< 18)')?.total).toBe(1);
    expect(rel.faixasEtarias.find((f) => f.faixa === '40 a 49')?.total).toBe(0);
    expect(rel.generoPorModalidade[0]).toEqual({
      modalidade: 'Surf',
      feminino: 1,
      masculino: 0,
    });

    mockPrisma.categoria.findUnique.mockResolvedValueOnce({
      id: 'cat-1',
      slug: 'surf-open',
      nome: 'Open',
      modalidade: { nome: 'Surf', coordenadorId: null },
      inscricoes: [
        {
          protocolo: 'FV-001',
          status: InscricaoStatus.CONFIRMADA,
          presencaDia: 'PENDENTE',
          nomeEquipe: '=CMD|calc',
          createdAt: new Date('2026-12-01T12:00:00Z'),
          user: {
            nomeCompleto: 'Marina Costa',
            email: 'marina@email.com',
            telefone: '22998765432',
            cidade: 'Saquarema',
          },
          integrantes: [
            {
              nomeCompleto: 'Marina Costa',
              cpf: '11122233344',
              dataNascimento: new Date('1996-03-14T00:00:00Z'),
              camiseta: 'M',
              situacao: 'CONFIRMADO',
            },
            {
              nomeCompleto: 'Parceiro Dois',
              cpf: '55566677788',
              dataNascimento: new Date('1995-08-20T00:00:00Z'),
              camiseta: 'G',
              situacao: 'CONFIRMADO',
            },
          ],
        },
      ],
    });
    const csv = await service.exportarCategoriaCsv(admin, 'cat-1');
    const textoCsv = csv.buffer.toString('utf8');
    expect(textoCsv).toContain(`"'=CMD|calc"`);
    expect(textoCsv).toContain('Parceiro Dois');
    expect(textoCsv).toContain('55566677788');
  });

  it('exportarEventoCsv junta todas as categorias do evento, com modalidade e categoria, e filtra o gestor', async () => {
    const inscricao = (protocolo: string, nome: string) => ({
      protocolo,
      status: InscricaoStatus.CONFIRMADA,
      presencaDia: 'PRESENTE',
      nomeEquipe: null,
      createdAt: new Date('2026-12-01T12:00:00Z'),
      user: { nomeCompleto: nome, email: 'x@email.com', telefone: null, cidade: 'Saquarema' },
      integrantes: [
        { nomeCompleto: nome, cpf: '11122233344', dataNascimento: new Date('1996-03-14T00:00:00Z'), camiseta: 'M', situacao: 'CONFIRMADO' },
      ],
    });
    mockPrisma.evento.findUnique.mockResolvedValueOnce({
      slug: 'festival-de-verao-2027',
      modalidades: [
        { nome: 'Surf', categorias: [{ nome: 'Open', inscricoes: [inscricao('FV-1', 'Ana Lima')] }, { nome: 'Sub 12', inscricoes: [] }] },
        { nome: 'Vôlei', categorias: [{ nome: 'Dupla', inscricoes: [inscricao('FV-2', 'Bia Souza')] }] },
      ],
    });
    const gestor = { id: 'g-1', role: AdminRole.GESTOR_MODALIDADE } as never;
    const csv = await service.exportarEventoCsv(gestor, 'festival-de-verao-2027');
    const linhas = csv.buffer.toString('utf8').replace(/^\uFEFF/, '').split('\r\n');
    expect(linhas[0].startsWith('"Modalidade";"Categoria";"Protocolo"')).toBe(true);
    expect(linhas.slice(1).map((l) => l.split(';').slice(0, 3).join(';'))).toEqual([
      '"Surf";"Open";"FV-1"',
      '"Vôlei";"Dupla";"FV-2"',
    ]);
    expect(csv.nomeArquivo).toBe('inscritos-festival-de-verao-2027.csv');
    const consulta = mockPrisma.evento.findUnique.mock.calls.at(-1)[0];
    expect(consulta.where).toEqual({ slug: 'festival-de-verao-2027' });
    expect(consulta.select.modalidades.where).toEqual({ coordenadorId: 'g-1' });

    mockPrisma.evento.findUnique.mockResolvedValueOnce(null);
    await expect(service.exportarEventoCsv(gestor, 'nao-existe')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('quaseLotada: restam até 2 vagas ou 10% delas, e ainda há vaga', () => {
    expect(quaseLotada(4, 3)).toBe(true);
    expect(quaseLotada(4, 1)).toBe(false);
    expect(quaseLotada(100, 90)).toBe(true);
    expect(quaseLotada(100, 89)).toBe(false);
    expect(quaseLotada(10, 10)).toBe(false);
    expect(quaseLotada(0, 0)).toBe(false);
  });
});
