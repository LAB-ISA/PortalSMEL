import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AdminRole, InscricaoStatus, Prisma } from '@prisma/client';
import { FilaEsperaService } from '../inscricoes/fila-espera.service';
import { PrismaService } from '../prisma/prisma.service';
import { ModalidadesService } from './modalidades.service';
import { STATUS_QUE_OCUPAM_VAGA } from '../common/constants/inscricao-vagas.constants';

describe('ModalidadesService', () => {
  let service: ModalidadesService;

  const adminGeral = {
    id: 'admin-1',
    nome: 'Administrador Geral',
    email: 'admin@email.com',
    role: AdminRole.ADMIN,
  };

  const mockTx = {
    $queryRaw: jest.fn(),
    categoria: {
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
    },
    inscricao: {
      count: jest.fn(),
    },
  };

  const mockPrisma = {
    evento: { findUnique: jest.fn() },
    tipoDocumento: { findMany: jest.fn() },
    modalidade: {
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    categoria: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    adminUser: {
      findUnique: jest.fn(),
    },
    $transaction: jest.fn(async (cb: (tx: typeof mockTx) => unknown) =>
      cb(mockTx),
    ),
  };

  const mockFilaEsperaService = {
    promoverProximos: jest.fn(),
    avisarPromovidos: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockTx.$queryRaw.mockResolvedValue([{ id: 'locked' }]);
    mockPrisma.evento.findUnique.mockResolvedValue({ id: 'ev-1' });
    mockPrisma.modalidade.count.mockResolvedValue(0);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ModalidadesService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
        {
          provide: FilaEsperaService,
          useValue: mockFilaEsperaService,
        },
      ],
    }).compile();

    service = module.get<ModalidadesService>(ModalidadesService);
  });

  it('deve calcular vagas, fila de espera e modoMenorPadrao e omitir contato/coordenador na vitrine pública', async () => {
    mockPrisma.modalidade.findMany.mockResolvedValueOnce([
      {
        id: 'mod-1',
        nome: 'Vôlei de Praia',
        slug: 'volei-de-praia',
        descricao: null,
        local: 'Praia de Itaúna',
        dataResumo: '24/01',
        horarioResumo: '08:00h',
        categorias: [
          {
            id: 'cat-1',
            nome: 'Dupla Escolinha (8 a 15 anos)',
            slug: 'volei-dupla-escolinha',
            atletasMin: 2, atletasMax: 2,
            limiteVagas: 4,
            idadeMinima: 8,
            idadeMaxima: 15,
            descricao: null,
            genero: 'LIVRE',
            exigeDeclaracaoCategoria: true,
            dataHoraInicio: null,
            inscricoesInicio: null,
            inscricoesFim: null,
            inscricoesAbertas: true,
            inscricoes: [
              { status: InscricaoStatus.PENDENTE_DOCUMENTOS },
              { status: InscricaoStatus.EM_ANALISE },
              { status: InscricaoStatus.CONFIRMADA },
            ],
          },
          {
            id: 'cat-2',
            nome: 'Dupla Master 40+',
            slug: 'volei-master-40',
            atletasMin: 2, atletasMax: 2,
            limiteVagas: 2,
            idadeMinima: 40,
            idadeMaxima: null,
            descricao: null,
            genero: 'LIVRE',
            exigeDeclaracaoCategoria: true,
            dataHoraInicio: null,
            inscricoesInicio: null,
            inscricoesFim: null,
            inscricoesAbertas: true,
            inscricoes: [
              { status: InscricaoStatus.CONFIRMADA },
              { status: InscricaoStatus.AGUARDANDO_EQUIPE },
              { status: InscricaoStatus.LISTA_ESPERA },
              { status: InscricaoStatus.LISTA_ESPERA },
            ],
          },
        ],
      },
    ]);

    const result = await service.listarPublicas();

    expect(result).toHaveLength(1);
    const modalidadePublica = result[0] as unknown as Record<string, unknown>;
    expect(modalidadePublica.contatoNome).toBeUndefined();
    expect(modalidadePublica.contatoWhatsapp).toBeUndefined();
    expect(modalidadePublica.coordenadorId).toBeUndefined();

    const [catEscolinha, catMaster] = result[0].categorias;

    expect(catEscolinha.vagasOcupadas).toBe(3);
    expect(catEscolinha.vagasDisponiveis).toBe(1);
    expect(catEscolinha.totalListaEspera).toBe(0);
    expect(catEscolinha.entraEmListaDeEspera).toBe(false);
    expect(catEscolinha.modoMenorPadrao).toBe(true);
    expect(catEscolinha.exigeDeclaracaoCategoria).toBe(true);

    expect(catMaster.vagasOcupadas).toBe(2);
    expect(catMaster.vagasDisponiveis).toBe(0);
    expect(catMaster.totalListaEspera).toBe(2);
    expect(catMaster.entraEmListaDeEspera).toBe(true);
    expect(catMaster.modoMenorPadrao).toBe(false);
    expect(catMaster.exigeDeclaracaoCategoria).toBe(true);
  });

  it('deve fechar inscrições automaticamente quando inscricoesFim já passou', async () => {
    mockPrisma.modalidade.findFirst.mockResolvedValueOnce({
      id: 'mod-2',
      nome: 'Futmesa',
      slug: 'futmesa',
      descricao: null,
      local: 'Praia de Itaúna',
      dataResumo: '10/01',
      horarioResumo: '10:00h',
      categorias: [
        {
          id: 'cat-expired',
          nome: 'Individual Masculino',
          slug: 'futmesa-ind',
          atletasMin: 1, atletasMax: 1,
          limiteVagas: 1,
          idadeMinima: null,
          idadeMaxima: null,
          descricao: null,
          genero: 'LIVRE',
          exigeDeclaracaoCategoria: true,
          dataHoraInicio: null,
          inscricoesInicio: null,
          inscricoesFim: new Date('2020-01-01T00:00:00.000Z'),
          inscricoesAbertas: true,
          inscricoes: [{ status: InscricaoStatus.CONFIRMADA }],
        },
      ],
    });

    const result = await service.buscarPublicaPorSlug('futmesa');
    const [cat] = result.categorias;

    expect(
      (result as unknown as Record<string, unknown>).contatoNome,
    ).toBeUndefined();
    expect(
      (result as unknown as Record<string, unknown>).contatoWhatsapp,
    ).toBeUndefined();
    expect(cat.inscricoesAbertas).toBe(false);
    expect(cat.entraEmListaDeEspera).toBe(false);
  });

  it('deve lançar NotFoundException quando o slug não existir ou a modalidade estiver inativa', async () => {
    mockPrisma.modalidade.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.buscarPublicaPorSlug('modalidade-inexistente'),
    ).rejects.toThrow(NotFoundException);
  });

  it('rotas públicas antigas só mostram modalidade ativa de evento publicado', async () => {
    mockPrisma.modalidade.findMany.mockResolvedValueOnce([]);
    await service.listarPublicas();
    expect(mockPrisma.modalidade.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { ativa: true, evento: { publicado: true } } }),
    );

    mockPrisma.modalidade.findFirst.mockResolvedValueOnce(null);
    await expect(service.buscarPublicaPorSlug('surf')).rejects.toThrow(NotFoundException);
    expect(mockPrisma.modalidade.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { slug: 'surf', ativa: true, evento: { publicado: true } } }),
    );
  });

  describe('listarAdmin', () => {
    const modalidadeAdminMock = {
      id: 'mod-1',
      nome: 'Surf',
      slug: 'surf',
      descricao: 'Etapa oficial',
      local: 'Praia de Itaúna',
      dataResumo: '17/01',
      horarioResumo: '08:00h',
      eventoId: 'ev-1',
      dataProva: null,
      documentos: [],
      ativa: true,
      contatoNome: 'Ernane',
      contatoWhatsapp: '5522999990000',
      coordenadorId: 'gestor-1',
      coordenador: {
        id: 'gestor-1',
        nome: 'Ernane Coordenador',
        email: 'gestor@email.com',
        ativo: true,
      },
      categorias: [],
    };

    it('retorna todas as modalidades com contato e coordenador para ADMIN', async () => {
      mockPrisma.modalidade.findMany.mockResolvedValueOnce([
        modalidadeAdminMock,
      ]);

      const res = await service.listarAdmin({
        id: 'admin-1',
        nome: 'Admin',
        email: 'admin@email.com',
        role: AdminRole.ADMIN,
      });

      expect(mockPrisma.modalidade.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} }),
      );
      expect(res[0].contatoNome).toBe('Ernane');
      expect(res[0].contatoWhatsapp).toBe('5522999990000');
      expect(res[0].coordenadorId).toBe('gestor-1');
    });

    it('filtra estritamente por coordenadorId quando role for GESTOR_MODALIDADE', async () => {
      mockPrisma.modalidade.findMany.mockResolvedValueOnce([
        modalidadeAdminMock,
      ]);

      await service.listarAdmin({
        id: 'gestor-1',
        nome: 'Ernane',
        email: 'gestor@email.com',
        role: AdminRole.GESTOR_MODALIDADE,
      });

      expect(mockPrisma.modalidade.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { coordenadorId: 'gestor-1' } }),
      );
    });
  });

  describe('criarModalidade & atualizarModalidade', () => {
    it('cria modalidade sem exigir coordenador prévio e gera slug normalizado', async () => {
      mockPrisma.modalidade.create.mockResolvedValueOnce({
        id: 'mod-nova',
        nome: 'Futevôlei de Areia',
        slug: 'futevolei-de-areia',
        descricao: null,
        local: 'Praia de Itaúna',
        dataResumo: '11/01',
        horarioResumo: '08:00h',
        eventoId: 'ev-1',
        dataProva: null,
        documentos: [],
        ativa: true,
        contatoNome: null,
        contatoWhatsapp: null,
        coordenadorId: null,
        coordenador: null,
        categorias: [],
      });

      const res = await service.criarModalidade({
        eventoId: 'ev-1',
        nome: '  Futevôlei de Areia  ',
        local: 'Praia de Itaúna',
        dataResumo: '11/01',
        horarioResumo: '08:00h',
      });

      expect(mockPrisma.adminUser.findUnique).not.toHaveBeenCalled();
      expect(mockPrisma.modalidade.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            nome: 'Futevôlei de Areia',
            slug: 'futevolei-de-areia',
            coordenadorId: null,
          }),
        }),
      );
      expect(res.slug).toBe('futevolei-de-areia');
    });

    it('rejeita coordenadorId que não seja GESTOR_MODALIDADE ativo', async () => {
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
        id: 'gestor-inativo',
        role: AdminRole.GESTOR_MODALIDADE,
        ativo: false,
      });

      await expect(
        service.criarModalidade({
          eventoId: 'ev-1',
          nome: 'Beach Tennis',
          local: 'Praia de Itaúna',
          dataResumo: '15/01',
          horarioResumo: '09:00h',
          coordenadorId: 'gestor-inativo',
        }),
      ).rejects.toThrow(BadRequestException);

      mockPrisma.adminUser.findUnique.mockResolvedValueOnce({
        id: 'admin-1',
        role: AdminRole.ADMIN,
        ativo: true,
      });

      await expect(
        service.criarModalidade({
          eventoId: 'ev-1',
          nome: 'Beach Tennis',
          local: 'Praia de Itaúna',
          dataResumo: '15/01',
          horarioResumo: '09:00h',
          coordenadorId: 'admin-1',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('converte erro P2002 em ConflictException ao criar modalidade duplicada', async () => {
      const p2002 = new Prisma.PrismaClientKnownRequestError('Unique', {
        code: 'P2002',
        clientVersion: '6.19.3',
      });
      mockPrisma.modalidade.create.mockRejectedValueOnce(p2002);

      await expect(
        service.criarModalidade({
          eventoId: 'ev-1',
          nome: 'Surf',
          local: 'Itaúna',
          dataResumo: '17/01',
          horarioResumo: '08:00h',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('permite vincular gestor ativo e desvincular com coordenadorId: null em atualizarModalidade', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValueOnce({ id: 'mod-1' });
      mockPrisma.modalidade.update.mockResolvedValueOnce({
        id: 'mod-1',
        nome: 'Surf',
        slug: 'surf',
        descricao: null,
        local: 'Itaúna',
        dataResumo: '17/01',
        horarioResumo: '08:00h',
        eventoId: 'ev-1',
        dataProva: null,
        documentos: [],
        ativa: true,
        contatoNome: null,
        contatoWhatsapp: null,
        coordenadorId: null,
        coordenador: null,
        categorias: [],
      });

      await service.atualizarModalidade('mod-1', { coordenadorId: null }, adminGeral);

      expect(mockPrisma.modalidade.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'mod-1' },
          data: expect.objectContaining({
            coordenador: { disconnect: true },
          }),
        }),
      );
    });
  });

  describe('criarCategoria', () => {
    it('cria categoria com exigeDeclaracaoCategoria true por padrão e slug derivado da modalidade', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValueOnce({
        id: 'mod-1',
        slug: 'volei-de-praia',
      });
      mockPrisma.categoria.create.mockResolvedValueOnce({
        id: 'cat-1',
        nome: 'Dupla Mista Open',
        slug: 'volei-de-praia-dupla-mista-open',
        atletasMin: 2, atletasMax: 2,
        limiteVagas: 16,
        idadeMinima: 16,
        idadeMaxima: null,
        descricao: null,
        genero: 'LIVRE',
        exigeDeclaracaoCategoria: true,
        dataHoraInicio: null,
        inscricoesInicio: null,
        inscricoesFim: null,
        inscricoesAbertas: true,
        inscricoes: [],
      });

      const res = await service.criarCategoria('mod-1', {
        genero: 'livre',
          nome: 'Dupla Mista Open',
        atletasMin: 2, atletasMax: 2,
        limiteVagas: 16,
        idadeMinima: 16,
      }, adminGeral);

      expect(res.slug).toBe('volei-de-praia-dupla-mista-open');
      expect(res.exigeDeclaracaoCategoria).toBe(true);
    });

    it('rejeita idadeMinima > idadeMaxima e inscricoesInicio >= inscricoesFim', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue({
        id: 'mod-1',
        slug: 'surf',
      });

      await expect(
        service.criarCategoria('mod-1', {
          genero: 'livre',
          nome: 'Faixa Inválida',
          atletasMin: 1, atletasMax: 1,
          limiteVagas: 10,
          idadeMinima: 18,
          idadeMaxima: 15,
        }, adminGeral),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.criarCategoria('mod-1', {
          genero: 'livre',
          nome: 'Janela Inválida',
          atletasMin: 1, atletasMax: 1,
          limiteVagas: 10,
          inscricoesInicio: '2027-01-20T00:00:00.000Z',
          inscricoesFim: '2027-01-10T00:00:00.000Z',
        }, adminGeral),
      ).rejects.toThrow(BadRequestException);
    });
    it('recusa atletasMin maior que atletasMax', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue({ id: 'mod-1', slug: 'futsal' });

      await expect(
        service.criarCategoria('mod-1', { genero: 'livre', nome: 'Adulto', atletasMin: 12, atletasMax: 8, limiteVagas: 10 }, adminGeral),
      ).rejects.toThrow('O mínimo de atletas não pode passar do máximo.');
      expect(mockPrisma.categoria.create).not.toHaveBeenCalled();
    });
  });

  describe('atualizarCategoria', () => {
    const categoriaBase = {
      id: 'cat-1',
      atletasMin: 2, atletasMax: 2,
      limiteVagas: 8,
      idadeMinima: null,
      idadeMaxima: null,
      inscricoesInicio: null,
      inscricoesFim: null,
    };

    it('bloqueia alteração de atletasMin/atletasMax quando a categoria já possui inscrições', async () => {
      mockPrisma.categoria.findUnique.mockResolvedValueOnce({
        id: 'cat-1',
        modalidadeId: 'mod-1',
        modalidade: { coordenadorId: null },
      });
      mockTx.categoria.findUnique.mockResolvedValueOnce(categoriaBase);
      mockTx.inscricao.count.mockResolvedValueOnce(3);

      await expect(
        service.atualizarCategoria('cat-1', { atletasMax: 4 }, adminGeral),
      ).rejects.toThrow(ConflictException);
      expect(mockTx.categoria.update).not.toHaveBeenCalled();
    });

    it('recusa atletasMin maior que atletasMax, contando o valor que já está salvo', async () => {
      mockPrisma.categoria.findUnique.mockResolvedValueOnce({ id: 'cat-1', modalidadeId: 'mod-1', modalidade: { coordenadorId: null } });
      mockTx.categoria.findUnique.mockResolvedValueOnce(categoriaBase);

      await expect(service.atualizarCategoria('cat-1', { atletasMin: 3 }, adminGeral)).rejects.toThrow(
        'O mínimo de atletas não pode passar do máximo.',
      );
      expect(mockTx.categoria.update).not.toHaveBeenCalled();
    });

    it('aceita mudar a faixa de atletas quando não há inscrições', async () => {
      mockPrisma.categoria.findUnique.mockResolvedValueOnce({ id: 'cat-1', modalidadeId: 'mod-1', modalidade: { coordenadorId: null } });
      mockTx.categoria.findUnique.mockResolvedValueOnce(categoriaBase);
      mockTx.inscricao.count.mockResolvedValueOnce(0);
      mockTx.categoria.findUniqueOrThrow.mockResolvedValueOnce({
        ...categoriaBase,
        atletasMin: 2,
        atletasMax: 4,
        nome: 'Dupla',
        slug: 'dupla',
        descricao: null,
        genero: 'LIVRE',
        exigeDeclaracaoCategoria: true,
        dataHoraInicio: null,
        inscricoesAbertas: true,
        inscricoes: [],
      });

      await service.atualizarCategoria('cat-1', { atletasMax: 4 }, adminGeral);
      expect(mockTx.categoria.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ atletasMax: 4 }) }),
      );
    });

    it('retorna 409 FILA_ESPERA_PROMOCAO_PENDENTE usando capacidadeRealAberta (não delta bruto) quando faltar confirmação', async () => {
      // Cenário crítico: limite foi reduzido para 8 com 10 ocupadas, e agora sobe para 12 -> capacidade real = 12 - 10 = 2 (não 4!)
      mockPrisma.categoria.findUnique.mockResolvedValueOnce({
        id: 'cat-1',
        modalidadeId: 'mod-1',
        modalidade: { coordenadorId: null },
      });
      mockTx.categoria.findUnique.mockResolvedValueOnce(categoriaBase);
      mockTx.inscricao.count
        .mockResolvedValueOnce(10) // vagasOcupadasAtuais
        .mockResolvedValueOnce(3); // totalNaFila

      let erroCapturado: unknown;
      try {
        await service.atualizarCategoria('cat-1', { limiteVagas: 12 }, adminGeral);
      } catch (err) {
        erroCapturado = err;
      }

      expect(erroCapturado).toBeInstanceOf(ConflictException);
      expect((erroCapturado as ConflictException).getResponse()).toMatchObject({
        code: 'FILA_ESPERA_PROMOCAO_PENDENTE',
        vagasAdicionais: 2,
        totalNaFila: 3,
        seraoPromovidos: 2,
      });
      expect(mockTx.categoria.update).not.toHaveBeenCalled();
      expect(mockFilaEsperaService.promoverProximos).not.toHaveBeenCalled();
    });

    it('promove exatamente capacidadeRealAberta quando confirmarPromocaoFila === true', async () => {
      mockPrisma.categoria.findUnique.mockResolvedValueOnce({
        id: 'cat-1',
        modalidadeId: 'mod-1',
        modalidade: { coordenadorId: null },
      });
      mockTx.categoria.findUnique.mockResolvedValueOnce(categoriaBase);
      mockTx.inscricao.count
        .mockResolvedValueOnce(10) // vagasOcupadasAtuais
        .mockResolvedValueOnce(3); // totalNaFila
      mockTx.categoria.update.mockResolvedValueOnce({});
      mockFilaEsperaService.promoverProximos.mockResolvedValueOnce([
        {
          inscricaoId: 'insc-1',
          protocolo: 'FVS-2027-AAAA',
          novoStatus: InscricaoStatus.PENDENTE_DOCUMENTOS,
        },
        {
          inscricaoId: 'insc-2',
          protocolo: 'FVS-2027-BBBB',
          novoStatus: InscricaoStatus.EM_ANALISE,
        },
      ]);
      mockTx.categoria.findUniqueOrThrow.mockResolvedValueOnce({
        id: 'cat-1',
        nome: 'Dupla Open',
        slug: 'volei-dupla-open',
        atletasMin: 2, atletasMax: 2,
        limiteVagas: 12,
        idadeMinima: null,
        idadeMaxima: null,
        descricao: null,
        genero: 'LIVRE',
        exigeDeclaracaoCategoria: true,
        dataHoraInicio: null,
        inscricoesInicio: null,
        inscricoesFim: null,
        inscricoesAbertas: true,
        inscricoes: [
          ...Array.from({ length: 12 }, () => ({
            status: InscricaoStatus.CONFIRMADA,
          })),
          { status: InscricaoStatus.LISTA_ESPERA },
        ],
      });

      const res = await service.atualizarCategoria('cat-1', {
        limiteVagas: 12,
        confirmarPromocaoFila: true,
      }, adminGeral);

      expect(mockTx.$queryRaw).toHaveBeenCalledTimes(2);
      expect(mockFilaEsperaService.promoverProximos).toHaveBeenCalledWith(
        mockTx,
        'cat-1',
        2,
      );
      expect(res.inscricoesPromovidas).toHaveLength(2);
      expect(res.vagasOcupadas).toBe(12);
      expect(res.totalListaEspera).toBe(1);
    });

    it('recusa diminuir limiteVagas abaixo das vagas já ocupadas', async () => {
      mockPrisma.categoria.findUnique.mockResolvedValueOnce({
        id: 'cat-1',
        modalidadeId: 'mod-1',
        modalidade: { coordenadorId: null },
      });
      mockTx.categoria.findUnique.mockResolvedValueOnce({
        ...categoriaBase,
        limiteVagas: 16,
      });
      mockTx.inscricao.count.mockResolvedValueOnce(10);

      await expect(
        service.atualizarCategoria('cat-1', { limiteVagas: 9 }, adminGeral),
      ).rejects.toThrow(
        'Esta categoria já tem 10 inscritos. O número de vagas não pode ser menor que isso.',
      );
      expect(mockTx.categoria.update).not.toHaveBeenCalled();
    });

    it('permite diminuir limiteVagas até o número de vagas já ocupadas', async () => {
      mockPrisma.categoria.findUnique.mockResolvedValueOnce({
        id: 'cat-1',
        modalidadeId: 'mod-1',
        modalidade: { coordenadorId: null },
      });
      mockTx.categoria.findUnique.mockResolvedValueOnce({
        ...categoriaBase,
        limiteVagas: 16,
      });
      mockTx.inscricao.count.mockResolvedValueOnce(10);
      mockTx.categoria.update.mockResolvedValueOnce({});
      mockTx.categoria.findUniqueOrThrow.mockResolvedValueOnce({
        id: 'cat-1',
        nome: 'Dupla Open',
        slug: 'volei-dupla-open',
        atletasMin: 2, atletasMax: 2,
        limiteVagas: 10,
        idadeMinima: null,
        idadeMaxima: null,
        descricao: null,
        genero: 'LIVRE',
        exigeDeclaracaoCategoria: true,
        dataHoraInicio: null,
        inscricoesInicio: null,
        inscricoesFim: null,
        inscricoesAbertas: true,
        inscricoes: Array.from({ length: 10 }, () => ({
          status: InscricaoStatus.CONFIRMADA,
        })),
      });

      const res = await service.atualizarCategoria('cat-1', { limiteVagas: 10 }, adminGeral);

      expect(mockTx.inscricao.count).toHaveBeenCalledWith({
        where: { categoriaId: 'cat-1', status: { in: STATUS_QUE_OCUPAM_VAGA } },
      });
      expect(mockFilaEsperaService.promoverProximos).not.toHaveBeenCalled();
      expect(res.limiteVagas).toBe(10);
      expect(res.vagasDisponiveis).toBe(0);
    });
  });
});
