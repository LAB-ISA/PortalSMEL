import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TurmasAdminService } from './turmas-admin.service';

const DTO = {
  nome: ' Sub-12 manhã ',
  diasSemana: ['terça', 'quinta'],
  horario: '8h às 9h30',
  local: 'Ginásio',
  faixaEtaria: '8 a 12 anos',
  idadeMinima: 8,
  idadeMaxima: 12,
  vagas: 20,
  matriculasAbertas: true,
  documentos: ['identidade', 'atestado'],
};

describe('TurmasAdminService', () => {
  let prisma: Record<string, any>;
  let matriculas: Record<string, jest.Mock>;
  let service: TurmasAdminService;

  beforeEach(() => {
    prisma = {
      projeto: { findUnique: jest.fn().mockResolvedValue({ id: 'proj-1' }) },
      tipoDocumento: {
        findMany: jest.fn().mockResolvedValue([
          { id: 't-atestado', slug: 'atestado', nome: 'Atestado' },
          { id: 't-rg', slug: 'identidade', nome: 'Identidade' },
        ]),
      },
      turma: {
        aggregate: jest.fn().mockResolvedValue({ _max: { ordem: 3 } }),
        create: jest.fn().mockResolvedValue({ id: 'turma-nova', nome: 'Sub-12 manhã' }),
        findFirst: jest.fn().mockResolvedValue({
          id: 'turma-1',
          nome: 'Sub-12',
          vagas: 20,
          idadeMinima: 8,
          idadeMaxima: 12,
          documentos: [{ tipo: { slug: 'identidade' } }],
        }),
        update: jest.fn(),
      },
      turmaDocumento: { deleteMany: jest.fn(), createMany: jest.fn() },
      matricula: { count: jest.fn().mockResolvedValue(5) },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    matriculas = {
      travarTurma: jest.fn(),
      preencherVagas: jest.fn().mockResolvedValue([]),
      avisarPromovidas: jest.fn(),
      recalcularAtivas: jest.fn(),
    };
    service = new TurmasAdminService(prisma as never, matriculas as never);
  });

  it('cria a turma no fim da lista, com os documentos na ordem pedida e textos sem espaço nas pontas', async () => {
    await expect(service.criar('surf', DTO)).resolves.toEqual({ id: 'turma-nova', nome: 'Sub-12 manhã' });
    const data = prisma.turma.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ projetoId: 'proj-1', nome: 'Sub-12 manhã', ordem: 4, vagas: 20 });
    expect(data.documentos.create).toEqual([
      { tipoId: 't-rg', ordem: 0 },
      { tipoId: 't-atestado', ordem: 1 },
    ]);
  });

  it('recusa projeto inexistente, documento desconhecido, idades trocadas e nome repetido', async () => {
    prisma.projeto.findUnique.mockResolvedValueOnce(null);
    await expect(service.criar('x', DTO)).rejects.toThrow(NotFoundException);
    await expect(service.criar('surf', { ...DTO, documentos: ['identidade', 'nada'] })).rejects.toThrow(/nada/);
    await expect(service.criar('surf', { ...DTO, idadeMinima: 15 })).rejects.toThrow(BadRequestException);
    prisma.turma.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' }),
    );
    await expect(service.criar('surf', DTO)).rejects.toThrow(ConflictException);
  });

  it('não deixa ficar com menos vagas do que as já ocupadas', async () => {
    await expect(service.editar('surf', 'turma-1', { vagas: 4 })).rejects.toThrow(/5 vagas ocupadas/);
    expect(prisma.turma.update).not.toHaveBeenCalled();
  });

  it('mais vagas fazem a fila andar (com e-mail) e documentos novos recalculam as matrículas ativas', async () => {
    matriculas.preencherVagas.mockResolvedValueOnce([{ matriculaId: 'mat-9' }]);
    await expect(
      service.editar('surf', 'turma-1', { vagas: 25, documentos: ['atestado'] }),
    ).resolves.toEqual({
      id: 'turma-1',
      nome: 'Sub-12',
      promovidas: 1,
      vagas: { antes: 20, depois: 25 },
      documentos: ['Atestado'],
    });
    expect(matriculas.travarTurma).toHaveBeenCalledWith(prisma, 'turma-1');
    expect(prisma.turma.update).toHaveBeenCalledWith({ where: { id: 'turma-1' }, data: { vagas: 25 } });
    expect(prisma.turmaDocumento.createMany).toHaveBeenCalledWith({
      data: [{ turmaId: 'turma-1', tipoId: 't-atestado', ordem: 0 }],
    });
    expect(matriculas.recalcularAtivas).toHaveBeenCalledWith({ turmaId: 'turma-1' });
    expect(matriculas.avisarPromovidas).toHaveBeenCalledWith([{ matriculaId: 'mat-9' }]);
  });

  it('turma de outro projeto dá 404', async () => {
    prisma.turma.findFirst.mockResolvedValueOnce(null);
    await expect(service.editar('outro', 'turma-1', { nome: 'X' })).rejects.toThrow(NotFoundException);
  });
});

describe('TurmasAdminService: o que mudou', () => {
  it('sem mudança de vagas nem de documentos, não diz que mudou', async () => {
    const prisma: Record<string, any> = {
      turma: {
        findFirst: jest.fn().mockResolvedValue({
          id: 't', nome: 'A', vagas: 10, idadeMinima: null, idadeMaxima: null,
          documentos: [{ tipo: { slug: 'rg' } }],
        }),
        update: jest.fn(),
      },
      tipoDocumento: { findMany: jest.fn().mockResolvedValue([{ id: 'x', slug: 'rg', nome: 'RG' }]) },
      turmaDocumento: { deleteMany: jest.fn(), createMany: jest.fn() },
      matricula: { count: jest.fn().mockResolvedValue(3) },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    const matriculas = {
      travarTurma: jest.fn(),
      preencherVagas: jest.fn().mockResolvedValue([]),
      avisarPromovidas: jest.fn(),
      recalcularAtivas: jest.fn(),
    };
    const s = new TurmasAdminService(prisma as never, matriculas as never);
    await expect(s.editar('p', 't', { vagas: 10, documentos: ['rg'], local: 'Praia' })).resolves.toEqual({
      id: 't',
      nome: 'A',
      promovidas: 0,
    });
  });
});
