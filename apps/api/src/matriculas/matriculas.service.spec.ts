import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { MatriculasService } from './matriculas.service';

const AGORA = new Date();
const ANO = AGORA.getUTCFullYear();
const nasc = (anos: number) => new Date(Date.UTC(ANO - anos, 0, 1));

const CONTA = { id: 'user-1', nomeCompleto: 'Marina Costa', cpf: '52998224725', dataNascimento: nasc(35) };
const DEP = { id: 'dep-1', responsavelId: 'user-1', nomeCompleto: 'Pedro Costa', cpf: '39053344705', dataNascimento: nasc(9) };

function turma(over: Record<string, unknown> = {}) {
  return {
    id: 'turma-1',
    nome: 'Iniciantes',
    vagas: 10,
    idadeMinima: 7,
    idadeMaxima: 11,
    matriculasAbertas: true,
    diasSemana: ['terça'],
    horario: '8h',
    local: 'Praia',
    faixaEtaria: '7 a 11 anos',
    ordem: 1,
    projeto: { slug: 'surf', nome: 'Escolinha de Surf', ativo: true },
    documentos: [{ tipo: { id: 't-rg', slug: 'identidade', nome: 'Identidade', reaproveitavel: true, ativo: true } }],
    ...over,
  };
}

function matricula(over: Record<string, unknown> = {}) {
  return {
    id: 'mat-1',
    protocolo: 'MT27-ABCDEF',
    turmaId: 'turma-1',
    userId: 'user-1',
    dependenteId: 'dep-1',
    alunoNome: DEP.nomeCompleto,
    alunoCpf: DEP.cpf,
    alunoNascimento: DEP.dataNascimento,
    status: 'PENDENTE_DOCUMENTOS',
    prazoEm: null,
    filaConfirmarAte: null,
    createdAt: AGORA,
    turma: turma(),
    historico: [],
    user: { id: 'user-1', nomeCompleto: CONTA.nomeCompleto, email: 'marina@email.com', telefone: null },
    ...over,
  };
}

describe('MatriculasService', () => {
  let prisma: Record<string, any>;
  let documentos: Record<string, jest.Mock>;
  let inscricoes: Record<string, jest.Mock>;
  let mail: Record<string, jest.Mock>;
  let service: MatriculasService;

  beforeEach(() => {
    prisma = {
      user: { findUnique: jest.fn().mockResolvedValue(CONTA) },
      dependente: { findFirst: jest.fn().mockResolvedValue(DEP) },
      turma: {
        findUnique: jest.fn().mockResolvedValue({ id: 'turma-1' }),
        findUniqueOrThrow: jest.fn().mockResolvedValue(turma()),
      },
      matricula: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(matricula()),
        findUniqueOrThrow: jest.fn().mockResolvedValue(matricula()),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue({ id: 'mat-1' }),
        update: jest.fn(),
      },
      matriculaHistorico: { create: jest.fn() },
      documentoPessoa: { findMany: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn(),
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    documentos = { gravar: jest.fn() };
    inscricoes = { recalcularDoDono: jest.fn() };
    mail = { avisar: jest.fn() };
    service = new MatriculasService(prisma as never, documentos as never, inscricoes as never, mail as never);
  });

  describe('criar', () => {
    it('matricula o dependente com vaga e trava a turma', async () => {
      const r = await service.criar('user-1', { turmaId: 'turma-1', dependenteId: 'dep-1' });
      expect(prisma.dependente.findFirst).toHaveBeenCalledWith({ where: { id: 'dep-1', responsavelId: 'user-1' } });
      expect(prisma.$queryRaw).toHaveBeenCalled();
      const dados = prisma.matricula.create.mock.calls[0][0].data;
      expect(dados).toMatchObject({ dependenteId: 'dep-1', alunoCpf: DEP.cpf, status: 'PENDENTE_DOCUMENTOS' });
      expect(dados.protocolo).toMatch(/^MT\d{2}-[2-9A-Z]{6}$/);
      expect(r).toMatchObject({ id: 'mat-1', status: 'pendente_documentos' });
    });

    it('dependente de outra pessoa dá 404 e não grava', async () => {
      prisma.dependente.findFirst.mockResolvedValue(null);
      await expect(service.criar('user-1', { turmaId: 'turma-1', dependenteId: 'dep-x' })).rejects.toThrow(NotFoundException);
      expect(prisma.matricula.create).not.toHaveBeenCalled();
    });

    it('confere a idade de quem vai fazer as aulas', async () => {
      await expect(service.criar('user-1', { turmaId: 'turma-1' })).rejects.toThrow(
        new BadRequestException('Marina Costa passa da idade máxima da turma (11 anos).'),
      );
    });

    it('turma fechada ou de projeto inativo não aceita matrícula', async () => {
      prisma.turma.findUniqueOrThrow.mockResolvedValue(turma({ matriculasAbertas: false }));
      await expect(service.criar('user-1', { turmaId: 'turma-1', dependenteId: 'dep-1' })).rejects.toThrow(BadRequestException);
      prisma.turma.findUniqueOrThrow.mockResolvedValue(turma({ projeto: { slug: 's', nome: 'S', ativo: false } }));
      await expect(service.criar('user-1', { turmaId: 'turma-1', dependenteId: 'dep-1' })).rejects.toThrow(NotFoundException);
    });

    it('a mesma pessoa (CPF) não entra duas vezes na turma', async () => {
      prisma.matricula.findFirst.mockResolvedValue({ id: 'outra' });
      await expect(service.criar('user-1', { turmaId: 'turma-1', dependenteId: 'dep-1' })).rejects.toThrow(ConflictException);
      expect(prisma.matricula.findFirst.mock.calls[0][0].where).toMatchObject({ turmaId: 'turma-1', alunoCpf: DEP.cpf });
    });

    it('turma lotada vai para a lista de espera', async () => {
      prisma.matricula.count.mockResolvedValueOnce(10).mockResolvedValue(1);
      prisma.matricula.findUnique.mockResolvedValue(matricula({ status: 'LISTA_ESPERA' }));
      prisma.matricula.findUniqueOrThrow.mockResolvedValue(matricula({ status: 'LISTA_ESPERA' }));
      const r = await service.criar('user-1', { turmaId: 'turma-1', dependenteId: 'dep-1' });
      expect(prisma.matricula.create.mock.calls[0][0].data).toMatchObject({ status: 'LISTA_ESPERA', prazoEm: null });
      expect(r).toMatchObject({ status: 'lista_espera', posicaoEspera: 1 });
    });

    it('sem documentos exigidos, a matrícula já sai confirmada', async () => {
      prisma.matricula.findUnique.mockResolvedValue(matricula({ turma: turma({ documentos: [] }) }));
      await service.criar('user-1', { turmaId: 'turma-1', dependenteId: 'dep-1' });
      expect(prisma.matricula.update).toHaveBeenCalledWith({
        where: { id: 'mat-1' },
        data: expect.objectContaining({ status: 'CONFIRMADA', prazoEm: null }),
      });
    });
  });

  it('matrícula de outra pessoa dá 404 (busca filtrada pelo dono)', async () => {
    await expect(service.buscarMinha('user-2', 'mat-1')).rejects.toThrow(NotFoundException);
    expect(prisma.matricula.findFirst).toHaveBeenCalledWith({ where: { id: 'mat-1', userId: 'user-2' }, select: { id: true } });
  });

  describe('enviarDocumento', () => {
    beforeEach(() => prisma.matricula.findFirst.mockResolvedValue({ id: 'mat-1' }));

    it('grava no perfil do dependente e recalcula matrículas e inscrições dele', async () => {
      await service.enviarDocumento('user-1', 'mat-1', 'identidade', { buffer: Buffer.from('x') });
      expect(documentos.gravar).toHaveBeenCalledWith(
        { donoChave: 'D:dep-1', tipoId: 't-rg', escopo: 'PERFIL', usuarioId: null, dependenteId: 'dep-1' },
        { buffer: Buffer.from('x') },
      );
      expect(inscricoes.recalcularDoDono).toHaveBeenCalledWith(prisma, 'D:dep-1', null, expect.any(Date));
    });

    it('recusa tipo que a turma não pede', async () => {
      await expect(service.enviarDocumento('user-1', 'mat-1', 'outro', { buffer: Buffer.from('x') })).rejects.toThrow(
        NotFoundException,
      );
      expect(documentos.gravar).not.toHaveBeenCalled();
    });
  });

  it('cancelar libera a vaga para o primeiro da fila, que tem 48 h para confirmar', async () => {
    prisma.matricula.findFirst.mockResolvedValue({ id: 'mat-1' });
    prisma.turma.findUniqueOrThrow.mockResolvedValue({ vagas: 10 });
    prisma.matricula.count.mockResolvedValue(9);
    prisma.matricula.findMany.mockImplementation((args: { where: { status?: unknown } }) =>
      Promise.resolve(args.where.status === 'LISTA_ESPERA' ? [{ id: 'mat-2' }] : []),
    );
    await service.cancelar('user-1', 'mat-1');
    expect(prisma.matricula.update).toHaveBeenCalledWith({
      where: { id: 'mat-1' },
      data: expect.objectContaining({ status: 'CANCELADA' }),
    });
    expect(prisma.matricula.update).toHaveBeenCalledWith({
      where: { id: 'mat-2' },
      data: { status: 'PENDENTE_DOCUMENTOS', filaConfirmarAte: expect.any(Date), prazoEm: null },
    });
    expect(mail.avisar).toHaveBeenCalledWith(expect.objectContaining({ assunto: 'Abriu uma vaga na turma' }));
  });

  describe('cancelarPelaOrganizacao', () => {
    it('cancela com o motivo, passa a vaga para a fila e avisa quem matriculou e quem ganhou a vaga', async () => {
      prisma.matricula.findFirst.mockResolvedValue({ turmaId: 'turma-1' });
      prisma.turma.findUniqueOrThrow.mockResolvedValue({ vagas: 10 });
      prisma.matricula.count.mockResolvedValue(9);
      prisma.matricula.findMany.mockImplementation((args: { where: { status?: unknown } }) =>
        Promise.resolve(args.where.status === 'LISTA_ESPERA' ? [{ id: 'mat-2' }] : []),
      );
      await expect(service.cancelarPelaOrganizacao('surf', 'mat-1', ' Mudou de cidade ')).resolves.toEqual({
        protocolo: 'MT27-ABCDEF',
        promovidas: 1,
      });
      expect(prisma.matricula.findFirst).toHaveBeenCalledWith({
        where: { id: 'mat-1', turma: { projeto: { slug: 'surf' } } },
        select: { turmaId: true },
      });
      expect(prisma.matricula.update).toHaveBeenCalledWith({
        where: { id: 'mat-1' },
        data: expect.objectContaining({
          status: 'CANCELADA',
          motivoCancelamento: 'Cancelada pela organização: Mudou de cidade',
        }),
      });
      const assuntos = mail.avisar.mock.calls.map((c) => c[0].assunto);
      expect(assuntos).toEqual(['Matrícula cancelada pela organização', 'Abriu uma vaga na turma']);
    });

    it('matrícula de outro projeto dá 404 e já cancelada dá 400', async () => {
      prisma.matricula.findFirst.mockResolvedValueOnce(null);
      await expect(service.cancelarPelaOrganizacao('outro', 'mat-1', 'Motivo qualquer')).rejects.toThrow(NotFoundException);
      prisma.matricula.findFirst.mockResolvedValueOnce({ turmaId: 'turma-1' });
      prisma.matricula.findUnique.mockResolvedValueOnce(matricula({ status: 'CANCELADA' }));
      await expect(service.cancelarPelaOrganizacao('surf', 'mat-1', 'Motivo qualquer')).rejects.toThrow(BadRequestException);
      expect(prisma.matricula.update).not.toHaveBeenCalled();
    });
  });

  it('confirmar vaga sem vaga esperando é recusado', async () => {
    prisma.matricula.findFirst.mockResolvedValue({ id: 'mat-1' });
    await expect(service.confirmarVaga('user-1', 'mat-1')).rejects.toThrow(BadRequestException);
  });
});
