import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { InscricaoStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ModalidadesService } from './modalidades.service';

describe('ModalidadesService', () => {
  let service: ModalidadesService;
  const mockPrisma = {
    modalidade: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ModalidadesService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
      ],
    }).compile();

    service = module.get<ModalidadesService>(ModalidadesService);
  });

  it('deve calcular vagasOcupadas, vagasDisponiveis e totalListaEspera corretamente para categorias abertas', async () => {
    mockPrisma.modalidade.findMany.mockResolvedValueOnce([
      {
        id: 'mod-1',
        nome: 'Vôlei de Praia',
        slug: 'volei-de-praia',
        descricao: null,
        local: 'Praia de Itaúna',
        dataResumo: '24/01',
        horarioResumo: '08:00h',
        contatoNome: 'Organização',
        contatoWhatsapp: '5522999844441',
        categorias: [
          {
            id: 'cat-1',
            nome: 'Dupla Masculina Open',
            slug: 'volei-dupla-masculina-open',
            tamanhoEquipe: 2,
            limiteVagas: 4,
            idadeMinima: null,
            idadeMaxima: null,
            dataHoraInicio: null,
            inscricoesAbertas: true,
            inscricoes: [
              { status: InscricaoStatus.PENDENTE_DOCUMENTOS },
              { status: InscricaoStatus.PENDENTE_ANALISE },
              { status: InscricaoStatus.CONFIRMADA },
            ],
          },
          {
            id: 'cat-2',
            nome: 'Dupla Master 40+',
            slug: 'volei-master-40',
            tamanhoEquipe: 2,
            limiteVagas: 2,
            idadeMinima: 40,
            idadeMaxima: null,
            dataHoraInicio: null,
            inscricoesAbertas: true,
            inscricoes: [
              { status: InscricaoStatus.CONFIRMADA },
              { status: InscricaoStatus.PENDENTE_CORRECAO },
              { status: InscricaoStatus.LISTA_DE_ESPERA },
              { status: InscricaoStatus.LISTA_DE_ESPERA },
            ],
          },
        ],
      },
    ]);

    const result = await service.listarPublicas();

    expect(result).toHaveLength(1);
    const [catOpen, catMaster] = result[0].categorias;

    expect(catOpen.vagasOcupadas).toBe(3);
    expect(catOpen.vagasDisponiveis).toBe(1);
    expect(catOpen.totalListaEspera).toBe(0);
    expect(catOpen.entraEmListaDeEspera).toBe(false);

    expect(catMaster.vagasOcupadas).toBe(2);
    expect(catMaster.vagasDisponiveis).toBe(0);
    expect(catMaster.totalListaEspera).toBe(2);
    expect(catMaster.entraEmListaDeEspera).toBe(true);
  });

  it('não deve marcar entraEmListaDeEspera quando inscricoesAbertas for false ou retornar vagas negativas', async () => {
    mockPrisma.modalidade.findFirst.mockResolvedValueOnce({
      id: 'mod-2',
      nome: 'Futmesa',
      slug: 'futmesa',
      descricao: null,
      local: 'Praia de Itaúna',
      dataResumo: '10/01',
      horarioResumo: '10:00h',
      contatoNome: 'SMELT',
      contatoWhatsapp: '5522999844441',
      categorias: [
        {
          id: 'cat-closed',
          nome: 'Individual Masculino',
          slug: 'futmesa-ind',
          tamanhoEquipe: 1,
          limiteVagas: 1,
          idadeMinima: null,
          idadeMaxima: null,
          dataHoraInicio: null,
          inscricoesAbertas: false,
          inscricoes: [
            { status: InscricaoStatus.CONFIRMADA },
            { status: InscricaoStatus.CONFIRMADA },
          ],
        },
      ],
    });

    const result = await service.buscarPublicaPorSlug('futmesa');
    const [cat] = result.categorias;

    expect(cat.vagasOcupadas).toBe(2);
    expect(cat.vagasDisponiveis).toBe(0);
    expect(cat.entraEmListaDeEspera).toBe(false);
  });

  it('deve lançar NotFoundException quando o slug não existir ou a modalidade estiver inativa', async () => {
    mockPrisma.modalidade.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.buscarPublicaPorSlug('modalidade-inexistente'),
    ).rejects.toThrow(NotFoundException);
  });
});
