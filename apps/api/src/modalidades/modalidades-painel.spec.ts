import {
  ArgumentMetadata,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { AdminRole, Prisma } from '@prisma/client';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { criarExcecaoValidacaoPt } from '../common/pipes/validation-exception.factory';
import { FilaEsperaService } from '../inscricoes/fila-espera.service';
import type { InscricaoAfetada } from '../inscricoes/mudanca-documentos.service';
import { MudancaDocumentosService } from '../inscricoes/mudanca-documentos.service';
import { ImagensPublicasService } from '../common/storage/imagens-publicas.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoriaDto } from './dtos/create-categoria.dto';
import { CreateModalidadeDto } from './dtos/create-modalidade.dto';
import { UpdateCategoriaDto } from './dtos/update-categoria.dto';
import { UpdateModalidadeDto } from './dtos/update-modalidade.dto';
import { ModalidadesService } from './modalidades.service';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: criarExcecaoValidacaoPt,
});

function validar(metatype: ArgumentMetadata['metatype'], corpo: object) {
  return pipe.transform(corpo, { type: 'body', metatype });
}

const EVENTO_ID = '6f1c2a8e-5b1d-4c1e-9a7f-2b3c4d5e6f70';

const modalidadeValida = {
  eventoId: EVENTO_ID,
  nome: 'Canoa Havaiana',
  local: 'Lagoa de Saquarema',
  dataResumo: '18/01',
  horarioResumo: '07:00h',
};

const categoriaValida = {
  nome: 'OC6 Misto',
  genero: 'misto',
  atletasMin: 6,
  atletasMax: 6,
  limiteVagas: 10,
};

const admin: AuthenticatedAdmin = {
  id: 'admin-1',
  nome: 'Carla',
  email: 'carla@email.com',
  role: AdminRole.ADMIN,
};
const gestor: AuthenticatedAdmin = {
  id: 'gestor-1',
  nome: 'Gestor',
  email: 'gestor@email.com',
  role: AdminRole.GESTOR_MODALIDADE,
};

function linhaModalidade(extra: Record<string, unknown> = {}) {
  return {
    id: 'mod-nova',
    eventoId: EVENTO_ID,
    nome: 'Canoa Havaiana',
    slug: 'canoa-havaiana',
    descricao: null,
    local: 'Lagoa de Saquarema',
    dataResumo: '18/01',
    horarioResumo: '07:00h',
    dataProva: null,
    tipo: 'competicao',
    ativa: true,
    contatoNome: null,
    contatoWhatsapp: null,
    coordenadorId: null,
    coordenador: null,
    categorias: [],
    documentos: [],
    ...extra,
  };
}

function linhaCategoria(extra: Record<string, unknown> = {}) {
  return {
    id: 'cat-1',
    nome: 'OC6 Misto',
    slug: 'canoa-havaiana-oc6-misto',
    descricao: null,
    genero: 'MISTO',
    atletasMin: 6,
    atletasMax: 6,
    limiteVagas: 10,
    idadeMinima: null,
    idadeMaxima: null,
    exigeDeclaracaoCategoria: true,
    dataHoraInicio: null,
    inscricoesInicio: null,
    inscricoesFim: null,
    inscricoesAbertas: true,
    inscricoes: [],
    ...extra,
  };
}

describe('DTOs de modalidade e categoria (whitelist)', () => {
  it.each(['cor', 'icone', 'pictograma', 'slug', 'ativa'])(
    'POST /admin/modalidades recusa %s',
    async (campo) => {
      await expect(
        validar(CreateModalidadeDto, { ...modalidadeValida, [campo]: 'x' }),
      ).rejects.toThrow(BadRequestException);
    },
  );

  it('POST /admin/modalidades exige eventoId e aceita dataProva e documentos', async () => {
    const { eventoId: _sem, ...semEvento } = modalidadeValida;
    await expect(validar(CreateModalidadeDto, semEvento)).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      validar(CreateModalidadeDto, {
        ...modalidadeValida,
        dataProva: '2027-01-18',
        documentos: ['rg', 'termo'],
      }),
    ).resolves.toBeInstanceOf(CreateModalidadeDto);
    await expect(
      validar(CreateModalidadeDto, { ...modalidadeValida, dataProva: '18/01/2027' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('tipo: aceita competicao e aulao, recusa outro valor, na criação e na edição', async () => {
    for (const tipo of ['competicao', 'aulao']) {
      await expect(validar(CreateModalidadeDto, { ...modalidadeValida, tipo })).resolves.toBeInstanceOf(CreateModalidadeDto);
      await expect(validar(UpdateModalidadeDto, { tipo })).resolves.toBeInstanceOf(UpdateModalidadeDto);
    }
    await expect(validar(CreateModalidadeDto, { ...modalidadeValida, tipo: 'oficina' })).rejects.toThrow(BadRequestException);
    await expect(validar(UpdateModalidadeDto, { tipo: 'oficina' })).rejects.toThrow(BadRequestException);
  });

  it('aparência: o painel escolhe cor, ícone e pictograma (ou nenhum) das listas do portal', async () => {
    await expect(
      validar(UpdateModalidadeDto, { cor: 'magenta', icone: 'remo', pictograma: 'surf' }),
    ).resolves.toBeInstanceOf(UpdateModalidadeDto);
    await expect(validar(UpdateModalidadeDto, { pictograma: null })).resolves.toBeInstanceOf(UpdateModalidadeDto);
    for (const errado of [{ cor: 'preto' }, { icone: 'foguete' }, { pictograma: 'xadrez' }, { cor: null }]) {
      await expect(validar(UpdateModalidadeDto, errado)).rejects.toThrow(BadRequestException);
    }
  });

  it.each(['eventoId', 'cor', 'icone', 'pictograma', 'slug', 'ativa'])(
    'PATCH /admin/modalidades/:id recusa %s inválido',
    async (campo) => {
      await expect(
        validar(UpdateModalidadeDto, { nome: 'Canoa', [campo]: 'x' }),
      ).rejects.toThrow(BadRequestException);
    },
  );

  it('categoria: aceita descricao e genero, recusa slug, tamanhoEquipe e gênero fora da lista', async () => {
    await expect(
      validar(CreateCategoriaDto, { ...categoriaValida, descricao: 'Barco de 6' }),
    ).resolves.toBeInstanceOf(CreateCategoriaDto);
    const { genero: _g, ...semGenero } = categoriaValida;
    await expect(validar(CreateCategoriaDto, semGenero)).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      validar(CreateCategoriaDto, { ...categoriaValida, genero: 'MISTO' }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      validar(CreateCategoriaDto, { ...categoriaValida, slug: 'x' }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      validar(CreateCategoriaDto, { ...categoriaValida, tamanhoEquipe: 6 }),
    ).rejects.toThrow(BadRequestException);
    await expect(validar(UpdateCategoriaDto, { slug: 'x' })).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      validar(UpdateCategoriaDto, { genero: 'feminino', descricao: null }),
    ).resolves.toBeInstanceOf(UpdateCategoriaDto);
  });
});

describe('ModalidadesService (painel)', () => {
  const mockTx = {
    $queryRaw: jest.fn(),
    categoria: {
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    inscricao: { count: jest.fn() },
    modalidade: { update: jest.fn() },
  };
  const mudanca = { recalcularModalidade: jest.fn(), avisar: jest.fn() };
  const mockPrisma = {
    evento: { findUnique: jest.fn() },
    tipoDocumento: { findMany: jest.fn() },
    modalidade: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    categoria: {
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    inscricao: { count: jest.fn() },
    adminUser: { findUnique: jest.fn() },
    $transaction: jest.fn(async (cb: (tx: typeof mockTx) => unknown) => cb(mockTx)),
  };
  const imagens = {
    salvar: jest.fn(),
    excluir: jest.fn(),
    url: jest.fn((nome: string | null) => (nome ? `/arquivos/publicos/${nome}` : null)),
  };
  let service: ModalidadesService;

  beforeEach(() => {
    jest.clearAllMocks();
    mockTx.$queryRaw.mockResolvedValue([]);
    service = new ModalidadesService(
      mockPrisma as unknown as PrismaService,
      { promoverProximos: jest.fn(), avisarPromovidos: jest.fn() } as unknown as FilaEsperaService,
      mudanca as unknown as MudancaDocumentosService,
      imagens as unknown as ImagensPublicasService,
    );
    mudanca.recalcularModalidade.mockResolvedValue([]);
  });

  describe('criarModalidade', () => {
    beforeEach(() => {
      mockPrisma.evento.findUnique.mockResolvedValue({ id: EVENTO_ID });
      mockPrisma.modalidade.findUnique.mockResolvedValue(null);
      mockPrisma.tipoDocumento.findMany.mockResolvedValue([]);
    });

    it('nasce competição; aulão só quando o painel pede', async () => {
      mockPrisma.modalidade.count.mockResolvedValue(0);
      mockPrisma.modalidade.create.mockResolvedValue(linhaModalidade());
      await service.criarModalidade({ ...modalidadeValida });
      expect(mockPrisma.modalidade.create.mock.calls[0][0].data.tipo).toBe('competicao');

      mockPrisma.modalidade.create.mockResolvedValue(linhaModalidade({ tipo: 'aulao' }));
      await service.criarModalidade({ ...modalidadeValida, tipo: 'aulao' });
      expect(mockPrisma.modalidade.create.mock.calls[1][0].data.tipo).toBe('aulao');
    });

    it('nasce com a cor do rodízio, ícone bola e sem pictograma', async () => {
      mockPrisma.modalidade.count.mockResolvedValue(7);
      mockPrisma.modalidade.create.mockResolvedValue(linhaModalidade());

      await service.criarModalidade({ ...modalidadeValida });

      expect(mockPrisma.modalidade.count).toHaveBeenCalledWith({
        where: { eventoId: EVENTO_ID },
      });
      const data = mockPrisma.modalidade.create.mock.calls[0][0].data;
      // CORES_ONDA[7 % 6] = 'amarelo'
      expect(data).toMatchObject({
        eventoId: EVENTO_ID,
        slug: 'canoa-havaiana',
        cor: 'amarelo',
        icone: 'bola',
        pictograma: null,
      });
    });

    it('grava dataProva e os documentos exigidos na ordem enviada', async () => {
      mockPrisma.modalidade.count.mockResolvedValue(0);
      mockPrisma.tipoDocumento.findMany.mockResolvedValue([
        { id: 't-termo', slug: 'termo' },
        { id: 't-rg', slug: 'rg' },
      ]);
      mockPrisma.modalidade.create.mockResolvedValue(
        linhaModalidade({
          dataProva: new Date('2027-01-18T00:00:00.000Z'),
          documentos: [{ tipo: { slug: 'rg' } }, { tipo: { slug: 'termo' } }],
        }),
      );

      const res = await service.criarModalidade({
        ...modalidadeValida,
        dataProva: '2027-01-18',
        documentos: ['rg', 'termo'],
      });

      expect(mockPrisma.tipoDocumento.findMany).toHaveBeenCalledWith({
        where: { slug: { in: ['rg', 'termo'] }, ativo: true },
        select: { id: true, slug: true },
      });
      const data = mockPrisma.modalidade.create.mock.calls[0][0].data;
      expect(data.cor).toBe('turquesa');
      expect(data.dataProva).toEqual(new Date('2027-01-18T00:00:00.000Z'));
      expect(data.documentos).toEqual({
        create: [
          { tipoId: 't-rg', ordem: 0 },
          { tipoId: 't-termo', ordem: 1 },
        ],
      });
      expect(res.dataProva).toBe('2027-01-18');
      expect(res.documentos).toEqual(['rg', 'termo']);
    });

    it('evento inexistente dá 404', async () => {
      mockPrisma.evento.findUnique.mockResolvedValue(null);
      await expect(service.criarModalidade({ ...modalidadeValida })).rejects.toThrow(
        new NotFoundException('Evento não encontrado.'),
      );
      expect(mockPrisma.modalidade.create).not.toHaveBeenCalled();
    });

    it('documento desconhecido (ou inativo) dá 400', async () => {
      mockPrisma.tipoDocumento.findMany.mockResolvedValue([{ id: 't-rg', slug: 'rg' }]);
      await expect(
        service.criarModalidade({
          ...modalidadeValida,
          documentos: ['rg', 'nao-existe'],
        }),
      ).rejects.toThrow(
        new BadRequestException('Tipo de documento desconhecido: nao-existe.'),
      );
      expect(mockPrisma.modalidade.create).not.toHaveBeenCalled();
    });

    it('nome repetido no mesmo evento dá 409', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue({ id: 'outra' });
      await expect(service.criarModalidade({ ...modalidadeValida })).rejects.toThrow(
        new ConflictException('Já existe uma modalidade com este nome neste evento.'),
      );
      expect(mockPrisma.modalidade.findUnique).toHaveBeenCalledWith({
        where: { eventoId_slug: { eventoId: EVENTO_ID, slug: 'canoa-havaiana' } },
        select: { id: true },
      });

      mockPrisma.modalidade.findUnique.mockResolvedValue(null);
      mockPrisma.modalidade.count.mockResolvedValue(0);
      mockPrisma.modalidade.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique', {
          code: 'P2002',
          clientVersion: '6',
        }),
      );
      await expect(service.criarModalidade({ ...modalidadeValida })).rejects.toThrow(
        'Já existe uma modalidade com este nome neste evento.',
      );
    });
  });

  describe('atualizarModalidade', () => {
    it('troca entre competição e aulão', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue({ id: 'mod-1', coordenadorId: gestor.id });
      mockPrisma.modalidade.update.mockResolvedValue(linhaModalidade({ id: 'mod-1', tipo: 'aulao' }));

      const res = await service.atualizarModalidade('mod-1', { tipo: 'aulao' }, gestor);

      expect(mockPrisma.modalidade.update.mock.calls[0][0].data).toEqual({ tipo: 'aulao' });
      expect(res.tipo).toBe('aulao');
    });

    it('grava a aparência escolhida no painel; sem pictograma, o site usa o ícone', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue({ id: 'mod-1', coordenadorId: gestor.id });
      mockPrisma.modalidade.update.mockResolvedValue(linhaModalidade({ id: 'mod-1' }));

      await service.atualizarModalidade('mod-1', { cor: 'roxo', icone: 'remo', pictograma: null }, gestor);

      expect(mockPrisma.modalidade.update.mock.calls[0][0].data).toEqual({ cor: 'roxo', icone: 'remo', pictograma: null });
    });

    it('gestor que coordena edita, sem mexer em slug nem aparência', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue({
        id: 'mod-1',
        coordenadorId: gestor.id,
      });
      mockPrisma.modalidade.update.mockResolvedValue(linhaModalidade({ id: 'mod-1' }));

      await service.atualizarModalidade('mod-1', { nome: 'Canoa' }, gestor);

      const data = mockPrisma.modalidade.update.mock.calls[0][0].data;
      expect(data).toEqual({ nome: 'Canoa' });
    });

    it('gestor de outra modalidade recebe 404', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue({
        id: 'mod-1',
        coordenadorId: 'outro-gestor',
      });
      await expect(
        service.atualizarModalidade('mod-1', { nome: 'Canoa' }, gestor),
      ).rejects.toThrow(new NotFoundException('Modalidade não encontrada.'));
      expect(mockPrisma.modalidade.update).not.toHaveBeenCalled();
    });

    it('gestor não troca o coordenador', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue({
        id: 'mod-1',
        coordenadorId: gestor.id,
      });
      await expect(
        service.atualizarModalidade('mod-1', { coordenadorId: null }, gestor),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.modalidade.update).not.toHaveBeenCalled();
    });

    it('troca a lista de documentos e a data da prova, na mesma transação do recálculo', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue({ id: 'mod-1', coordenadorId: null, documentos: [] });
      mockPrisma.tipoDocumento.findMany.mockResolvedValue([{ id: 't-rg', slug: 'rg' }]);
      mockTx.modalidade.update.mockResolvedValue(linhaModalidade({ id: 'mod-1' }));

      await service.atualizarModalidade(
        'mod-1',
        { documentos: ['rg'], dataProva: null },
        admin,
      );

      const data = mockTx.modalidade.update.mock.calls[0][0].data;
      expect(data.documentos).toEqual({
        deleteMany: {},
        create: [{ tipoId: 't-rg', ordem: 0 }],
      });
      expect(data.dataProva).toBeNull();
      expect(mudanca.recalcularModalidade).toHaveBeenCalledWith(mockTx, 'mod-1', ['t-rg'], expect.any(Date));
    });

    describe('documento novo com gente já inscrita', () => {
      const afetada = (over: Partial<InscricaoAfetada> = {}): InscricaoAfetada => ({
        inscricaoId: 'i1',
        protocolo: 'FV-1',
        anterior: 'CONFIRMADA',
        novo: 'PENDENTE_DOCUMENTOS',
        para: 'a@email.com',
        nome: 'Ana',
        prova: 'Surf · Open',
        faltando: ['Atestado médico'],
        ...over,
      });

      beforeEach(() => {
        mockPrisma.modalidade.findUnique.mockResolvedValue({ id: 'mod-1', coordenadorId: null, documentos: [{ tipoId: 't-rg' }] });
        mockPrisma.tipoDocumento.findMany.mockResolvedValue([
          { id: 't-rg', slug: 'rg' },
          { id: 't-at', slug: 'atestado-medico' },
        ]);
        mockTx.modalidade.update.mockResolvedValue(linhaModalidade({ id: 'mod-1' }));
        mudanca.recalcularModalidade.mockResolvedValue([afetada(), afetada({ inscricaoId: 'i2', protocolo: 'FV-2', anterior: 'PENDENTE_DOCUMENTOS' })]);
      });

      it('sem confirmar, não salva (a transação desfaz) e diz quantas inscrições e quais documentos', async () => {
        const erro = await service
          .atualizarModalidade('mod-1', { documentos: ['rg', 'atestado-medico'] }, admin)
          .catch((e: unknown) => e);
        expect(erro).toBeInstanceOf(ConflictException);
        const corpo = (erro as ConflictException).getResponse() as { codigo: string; message: string };
        expect(corpo.codigo).toBe('CONFIRMAR_DOCUMENTOS');
        expect(corpo.message).toBe(
          'Esta mudança pede Atestado médico a 2 inscrições já feitas (1 delas estava confirmada e volta para "faltam documentos"). ' +
            'Cada responsável recebe um e-mail e tem 7 dias para enviar; sem o documento, a inscrição é cancelada.',
        );
        expect(mudanca.recalcularModalidade).toHaveBeenCalledWith(mockTx, 'mod-1', ['t-at'], expect.any(Date));
        expect(mudanca.avisar).not.toHaveBeenCalled();
      });

      it('confirmado, salva e avisa cada responsável depois da transação', async () => {
        await service.atualizarModalidade('mod-1', { documentos: ['rg', 'atestado-medico'], confirmarDocumentos: true }, admin);
        expect(mockTx.modalidade.update).toHaveBeenCalled();
        expect(mudanca.avisar).toHaveBeenCalledWith([
          expect.objectContaining({ inscricaoId: 'i1' }),
          expect.objectContaining({ inscricaoId: 'i2' }),
        ]);
      });

      it('só mudar a ordem não recalcula nada', async () => {
        mockPrisma.modalidade.findUnique.mockResolvedValue({
          id: 'mod-1',
          coordenadorId: null,
          documentos: [{ tipoId: 't-rg' }, { tipoId: 't-at' }],
        });
        await service.atualizarModalidade('mod-1', { documentos: ['atestado-medico', 'rg'] }, admin);
        expect(mudanca.recalcularModalidade).not.toHaveBeenCalled();
      });

      it('tirar um documento recalcula (pode confirmar alguém) sem pedir confirmação', async () => {
        mudanca.recalcularModalidade.mockResolvedValue([]);
        mockPrisma.modalidade.findUnique.mockResolvedValue({
          id: 'mod-1',
          coordenadorId: null,
          documentos: [{ tipoId: 't-rg' }, { tipoId: 't-at' }],
        });
        mockPrisma.tipoDocumento.findMany.mockResolvedValue([{ id: 't-rg', slug: 'rg' }]);
        await service.atualizarModalidade('mod-1', { documentos: ['rg'] }, admin);
        expect(mudanca.recalcularModalidade).toHaveBeenCalledWith(mockTx, 'mod-1', [], expect.any(Date));
        expect(mudanca.avisar).toHaveBeenCalledWith([]);
      });
    });

    it('nome repetido no evento dá 409', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue({ id: 'mod-1', coordenadorId: null });
      mockPrisma.modalidade.update.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique', {
          code: 'P2002',
          clientVersion: '6',
        }),
      );
      await expect(
        service.atualizarModalidade('mod-1', { nome: 'Surf' }, admin),
      ).rejects.toThrow('Já existe uma modalidade com este nome neste evento.');
    });
  });

  describe('listarAdmin', () => {
    it('filtra pelo slug do evento e, para o gestor, pelas que ele coordena', async () => {
      mockPrisma.modalidade.findMany.mockResolvedValue([]);
      await service.listarAdmin(gestor, 'festival-de-verao');
      expect(mockPrisma.modalidade.findMany.mock.calls[0][0].where).toEqual({
        coordenadorId: gestor.id,
        evento: { slug: 'festival-de-verao' },
      });
      await service.listarAdmin(admin);
      expect(mockPrisma.modalidade.findMany.mock.calls[1][0].where).toEqual({});
    });
  });

  describe('categorias do gestor', () => {
    it('gestor criando categoria em modalidade de outro dá 404', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue({
        id: 'mod-1',
        slug: 'surf',
        coordenadorId: 'outro-gestor',
      });
      await expect(
        service.criarCategoria('mod-1', { ...categoriaValida, genero: 'misto' }, gestor),
      ).rejects.toThrow(new NotFoundException('Modalidade não encontrada.'));
      expect(mockPrisma.categoria.create).not.toHaveBeenCalled();
    });

    it('cria categoria com descricao e genero em maiúsculas no banco', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue({
        id: 'mod-1',
        slug: 'canoa-havaiana',
        coordenadorId: gestor.id,
      });
      mockPrisma.categoria.create.mockResolvedValue(linhaCategoria());

      const res = await service.criarCategoria(
        'mod-1',
        { ...categoriaValida, genero: 'misto', descricao: ' Barco de 6 ' },
        gestor,
      );

      const data = mockPrisma.categoria.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        genero: 'MISTO',
        descricao: 'Barco de 6',
        slug: 'canoa-havaiana-oc6-misto',
      });
      expect(res.genero).toBe('misto');
    });

    it('gestor editando categoria de outra modalidade dá 404', async () => {
      mockPrisma.categoria.findUnique.mockResolvedValue({
        id: 'cat-1',
        modalidadeId: 'mod-1',
        modalidade: { coordenadorId: 'outro-gestor' },
      });
      await expect(
        service.atualizarCategoria('cat-1', { limiteVagas: 5 }, gestor),
      ).rejects.toThrow(new NotFoundException('Categoria não encontrada.'));
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('gestor editando categoria da sua modalidade passa', async () => {
      mockPrisma.categoria.findUnique.mockResolvedValue({
        id: 'cat-1',
        modalidadeId: 'mod-1',
        modalidade: { coordenadorId: gestor.id },
      });
      mockTx.categoria.findUnique.mockResolvedValue({
        id: 'cat-1',
        atletasMin: 6,
        atletasMax: 6,
        limiteVagas: 10,
        idadeMinima: null,
        idadeMaxima: null,
        inscricoesInicio: null,
        inscricoesFim: null,
      });
      mockTx.categoria.findUniqueOrThrow.mockResolvedValue(
        linhaCategoria({ descricao: 'Nova', genero: 'FEMININO' }),
      );

      const res = await service.atualizarCategoria(
        'cat-1',
        { descricao: 'Nova', genero: 'feminino' },
        gestor,
      );

      expect(mockTx.categoria.update.mock.calls[0][0].data).toEqual({
        descricao: 'Nova',
        genero: 'FEMININO',
      });
      expect(res.genero).toBe('feminino');
    });
  });

  describe('criarCategoriasEmLote', () => {
    const lote = { genero: 'livre' as const, atletasMin: 1, atletasMax: 1, limiteVagas: 24, idadeMaxima: 12 };

    beforeEach(() => {
      mockPrisma.modalidade.findUnique.mockResolvedValue({ id: 'mod-1', slug: 'surf', coordenadorId: null });
    });

    it('cria todas numa transação, com os mesmos ajustes e um slug por nome', async () => {
      mockTx.categoria.create.mockImplementation(({ data }: { data: { nome: string } }) => linhaCategoria({ nome: data.nome }));
      const res = await service.criarCategoriasEmLote('mod-1', { ...lote, nomes: [' Masculino Sub 12 ', 'Feminino Sub 12', 'Misto  Sub 12'] }, admin);
      expect(mockPrisma.$transaction).toHaveBeenCalled();
      expect(res).toHaveLength(3);
      const dados = mockTx.categoria.create.mock.calls.map((c) => c[0].data);
      expect(dados.map((d) => d.slug)).toEqual(['surf-masculino-sub-12', 'surf-feminino-sub-12', 'surf-misto-sub-12']);
      expect(dados.map((d) => d.nome)).toEqual(['Masculino Sub 12', 'Feminino Sub 12', 'Misto Sub 12']);
      expect(dados[0]).toMatchObject({ modalidadeId: 'mod-1', genero: 'LIVRE', limiteVagas: 24, idadeMaxima: 12, idadeMinima: null });
    });

    it('nome repetido na lista não cria nenhuma', async () => {
      await expect(service.criarCategoriasEmLote('mod-1', { ...lote, nomes: ['Open', 'open '] }, admin)).rejects.toThrow(
        new BadRequestException('O nome "open" aparece mais de uma vez na lista.'),
      );
      expect(mockTx.categoria.create).not.toHaveBeenCalled();
    });

    it('nome que já existe desfaz o lote e diz qual foi', async () => {
      mockTx.categoria.create
        .mockResolvedValueOnce(linhaCategoria({ nome: 'Sub 12' }))
        .mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('duplicado', { code: 'P2002', clientVersion: 'x' }));
      await expect(service.criarCategoriasEmLote('mod-1', { ...lote, nomes: ['Sub 12', 'Open'] }, admin)).rejects.toThrow(
        new ConflictException('Já existe a categoria "Open" nesta modalidade. Nenhuma categoria foi criada.'),
      );
    });

    it('gestor de outra modalidade dá 404 e faixa de idade inválida é recusada', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue({ id: 'mod-1', slug: 'surf', coordenadorId: 'outro' });
      await expect(service.criarCategoriasEmLote('mod-1', { ...lote, nomes: ['Open'] }, gestor)).rejects.toThrow(NotFoundException);
      mockPrisma.modalidade.findUnique.mockResolvedValue({ id: 'mod-1', slug: 'surf', coordenadorId: null });
      await expect(service.criarCategoriasEmLote('mod-1', { ...lote, idadeMinima: 15, nomes: ['Open'] }, admin)).rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('removerCategoria', () => {
    it('com uma inscrição (de qualquer status) dá 409', async () => {
      mockPrisma.categoria.findUnique.mockResolvedValue({
        id: 'cat-1',
        modalidadeId: 'mod-1',
        modalidade: { coordenadorId: null },
      });
      mockTx.inscricao.count.mockResolvedValue(1);

      await expect(service.removerCategoria('cat-1', admin)).rejects.toThrow(
        new ConflictException(
          'Esta categoria já tem inscrições e não pode ser removida. Feche as inscrições dela.',
        ),
      );
      expect(mockTx.inscricao.count).toHaveBeenCalledWith({
        where: { categoriaId: 'cat-1' },
      });
    });

    it('sem inscrição, apaga', async () => {
      mockPrisma.categoria.findUnique.mockResolvedValue({
        id: 'cat-1',
        modalidadeId: 'mod-1',
        modalidade: { coordenadorId: gestor.id },
      });
      mockTx.inscricao.count.mockResolvedValue(0);

      await service.removerCategoria('cat-1', gestor);

      expect(mockTx.categoria.delete).toHaveBeenCalledWith({ where: { id: 'cat-1' } });
    });

    it('gestor removendo categoria de outro dá 404; inexistente também', async () => {
      mockPrisma.categoria.findUnique.mockResolvedValue({
        id: 'cat-1',
        modalidadeId: 'mod-1',
        modalidade: { coordenadorId: 'outro' },
      });
      await expect(service.removerCategoria('cat-1', gestor)).rejects.toThrow(
        new NotFoundException('Categoria não encontrada.'),
      );
      mockPrisma.categoria.findUnique.mockResolvedValue(null);
      await expect(service.removerCategoria('x', admin)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });
  });
  describe('foto de capa', () => {
    const buffer = Buffer.from('foto');
    const daCarla = { id: 'mod-1', imagem: 'antiga.webp', coordenadorId: null };

    it('troca: salva a nova, grava com a descrição, apaga a antiga e devolve a URL', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue(daCarla);
      imagens.salvar.mockResolvedValue('nova.webp');
      mockPrisma.modalidade.update.mockResolvedValue({});
      const res = await service.trocarImagem('mod-1', { buffer }, '  Surfista na onda  ', admin);
      expect(imagens.salvar).toHaveBeenCalledWith(buffer);
      expect(mockPrisma.modalidade.update.mock.calls[0][0]).toEqual({
        where: { id: 'mod-1' },
        data: { imagem: 'nova.webp', imagemDescricao: 'Surfista na onda' },
      });
      expect(imagens.excluir).toHaveBeenCalledWith('antiga.webp');
      expect(res).toEqual({ imagem: '/arquivos/publicos/nova.webp', imagemDescricao: 'Surfista na onda' });
    });

    it('gestor só troca a foto da modalidade que coordena (a dos outros é 404)', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue({ ...daCarla, coordenadorId: 'outro-gestor' });
      await expect(service.trocarImagem('mod-1', { buffer }, 'x', gestor)).rejects.toThrow(NotFoundException);
      expect(imagens.salvar).not.toHaveBeenCalled();

      mockPrisma.modalidade.findUnique.mockResolvedValue({ ...daCarla, coordenadorId: gestor.id });
      imagens.salvar.mockResolvedValue('nova.webp');
      mockPrisma.modalidade.update.mockResolvedValue({});
      await expect(service.trocarImagem('mod-1', { buffer }, 'x', gestor)).resolves.toMatchObject({ imagemDescricao: 'x' });
    });

    it('sem arquivo ou sem descrição dá 400, sem salvar nada', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue(daCarla);
      await expect(service.trocarImagem('mod-1', undefined, 'x', admin)).rejects.toThrow(BadRequestException);
      await expect(service.trocarImagem('mod-1', { buffer }, '   ', admin)).rejects.toThrow(BadRequestException);
      expect(imagens.salvar).not.toHaveBeenCalled();
    });

    it('se gravar no banco falhar, apaga a nova e mantém a antiga', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue(daCarla);
      imagens.salvar.mockResolvedValue('nova.webp');
      mockPrisma.modalidade.update.mockRejectedValue(new Error('banco fora'));
      await expect(service.trocarImagem('mod-1', { buffer }, 'x', admin)).rejects.toThrow('banco fora');
      expect(imagens.excluir).toHaveBeenCalledWith('nova.webp');
      expect(imagens.excluir).not.toHaveBeenCalledWith('antiga.webp');
    });

    it('remover: limpa no banco e apaga o arquivo; gestor de outra modalidade dá 404', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue(daCarla);
      mockPrisma.modalidade.update.mockResolvedValue({});
      await service.removerImagem('mod-1', admin);
      expect(mockPrisma.modalidade.update.mock.calls[0][0]).toEqual({
        where: { id: 'mod-1' },
        data: { imagem: null, imagemDescricao: null },
      });
      expect(imagens.excluir).toHaveBeenCalledWith('antiga.webp');

      mockPrisma.modalidade.findUnique.mockResolvedValue({ ...daCarla, coordenadorId: 'outro-gestor' });
      await expect(service.removerImagem('mod-1', gestor)).rejects.toThrow(NotFoundException);
    });
  });
});
