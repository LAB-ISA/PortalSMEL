import { diasDeRetencao, RetencaoDocumentosService } from './retencao-documentos.service';

const AGORA = new Date('2027-06-01T12:00:00Z');
const DIA = 24 * 60 * 60 * 1000;
const CORTE = new Date(AGORA.getTime() - 90 * DIA);
const ANTES_DO_CORTE = new Date(CORTE.getTime() - DIA);
const DEPOIS_DO_CORTE = new Date(CORTE.getTime() + DIA);

describe('diasDeRetencao', () => {
  it('usa 90 dias por padrão, aceita o valor do ambiente e não deixa ficar abaixo de 30', () => {
    expect(diasDeRetencao(undefined)).toBe(90);
    expect(diasDeRetencao('')).toBe(90);
    expect(diasDeRetencao('texto')).toBe(90);
    expect(diasDeRetencao('120')).toBe(120);
    expect(diasDeRetencao('10')).toBe(30);
    expect(diasDeRetencao('-5')).toBe(30);
  });
});

describe('RetencaoDocumentosService.verificar', () => {
  let prisma: Record<string, any>;
  let storage: { excluirArquivos: jest.Mock };
  let service: RetencaoDocumentosService;

  const doc = (id: string, donoChave: string, escopo = 'PERFIL') => ({ id, donoChave, escopo, caminhoArquivo: `${id}.pdf` });

  beforeEach(() => {
    prisma = {
      documentoPessoa: { findMany: jest.fn().mockResolvedValue([]), deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      inscricao: { findMany: jest.fn().mockResolvedValue([]) },
      matricula: { findMany: jest.fn().mockResolvedValue([]) },
      integranteInscricao: { findMany: jest.fn().mockResolvedValue([]) },
    };
    storage = { excluirArquivos: jest.fn().mockResolvedValue(undefined) };
    service = new RetencaoDocumentosService(prisma as never, storage as never);
  });

  it('só olha documentos parados há mais do que o prazo e anda de 200 em 200', async () => {
    await service.verificar(AGORA, 90);
    expect(prisma.documentoPessoa.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { updatedAt: { lt: CORTE } }, orderBy: { id: 'asc' }, take: 200 }),
    );
  });

  it('documento do perfil sem uso: apaga a linha e depois o arquivo', async () => {
    prisma.documentoPessoa.findMany.mockResolvedValueOnce([doc('d1', 'U:u1'), doc('d2', 'D:dep1')]);

    await expect(service.verificar(AGORA, 90)).resolves.toEqual({ apagados: 2 });

    expect(prisma.documentoPessoa.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['d1', 'd2'] } } });
    expect(storage.excluirArquivos).toHaveBeenCalledWith(['d1.pdf', 'd2.pdf']);
    expect(prisma.documentoPessoa.deleteMany.mock.invocationCallOrder[0]).toBeLessThan(storage.excluirArquivos.mock.invocationCallOrder[0]);
  });

  it('documento do perfil de quem ainda tem inscrição ativa em evento que não passou do prazo, ou matrícula ativa, fica', async () => {
    prisma.documentoPessoa.findMany.mockResolvedValueOnce([
      doc('d1', 'U:u1'), // inscrição ativa
      doc('d2', 'D:dep1'), // matrícula ativa
      doc('d3', 'C:12345678901'), // menor sem conta numa inscrição ativa
      doc('d4', 'U:u4'), // sem uso
    ]);
    prisma.integranteInscricao.findMany.mockResolvedValueOnce([
      { userId: 'u1', dependenteId: null, cpf: '1' },
      { userId: null, dependenteId: null, cpf: '12345678901' },
    ]);
    prisma.matricula.findMany.mockResolvedValueOnce([{ userId: 'u2', dependenteId: 'dep1' }]);

    await expect(service.verificar(AGORA, 90)).resolves.toEqual({ apagados: 1 });

    expect(prisma.documentoPessoa.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['d4'] } } });
    // Só conta como uso inscrição que não foi encerrada e cujo evento terminou depois do corte.
    expect(prisma.integranteInscricao.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          inscricao: {
            status: { notIn: ['CANCELADA', 'RECUSADA'] },
            categoria: { modalidade: { evento: { dataFim: { gte: CORTE } } } },
          },
          OR: [
            { userId: { in: ['u1', 'u4'] } },
            { dependenteId: { in: ['dep1'] } },
            { cpf: { in: ['12345678901'] }, userId: null, dependenteId: null },
          ],
        },
      }),
    );
    expect(prisma.matricula.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: { not: 'CANCELADA' },
          OR: [{ userId: { in: ['u1', 'u4'] }, dependenteId: null }, { dependenteId: { in: ['dep1'] } }],
        },
      }),
    );
  });

  it('documento de inscrição: apaga quando o evento acabou há mais do que o prazo, ou quando foi cancelada ou recusada há mais do que o prazo; senão fica', async () => {
    prisma.documentoPessoa.findMany.mockResolvedValueOnce([
      doc('d1', 'U:u1', 'i-evento-antigo'),
      doc('d2', 'U:u1', 'i-cancelada-antiga'),
      doc('d3', 'U:u1', 'i-cancelada-recente'),
      doc('d4', 'U:u1', 'i-evento-recente'),
      doc('d5', 'U:u1', 'i-sumiu'),
    ]);
    const evento = (dataFim: Date) => ({ categoria: { modalidade: { evento: { dataFim } } } });
    prisma.inscricao.findMany.mockResolvedValueOnce([
      { id: 'i-evento-antigo', status: 'CONFIRMADA', canceladaEm: null, updatedAt: ANTES_DO_CORTE, ...evento(ANTES_DO_CORTE) },
      { id: 'i-cancelada-antiga', status: 'CANCELADA', canceladaEm: ANTES_DO_CORTE, updatedAt: ANTES_DO_CORTE, ...evento(DEPOIS_DO_CORTE) },
      { id: 'i-cancelada-recente', status: 'CANCELADA', canceladaEm: DEPOIS_DO_CORTE, updatedAt: DEPOIS_DO_CORTE, ...evento(DEPOIS_DO_CORTE) },
      { id: 'i-evento-recente', status: 'CONFIRMADA', canceladaEm: null, updatedAt: ANTES_DO_CORTE, ...evento(DEPOIS_DO_CORTE) },
    ]);

    await expect(service.verificar(AGORA, 90)).resolves.toEqual({ apagados: 3 });

    expect(prisma.documentoPessoa.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['d1', 'd2', 'd5'] } } });
  });

  it('documento de matrícula: só apaga quando a matrícula foi cancelada há mais do que o prazo', async () => {
    prisma.documentoPessoa.findMany.mockResolvedValueOnce([doc('d1', 'U:u1', 'm-antiga'), doc('d2', 'U:u1', 'm-ativa'), doc('d3', 'U:u1', 'm-recente')]);
    prisma.matricula.findMany.mockResolvedValueOnce([
      { id: 'm-antiga', status: 'CANCELADA', canceladaEm: ANTES_DO_CORTE, updatedAt: ANTES_DO_CORTE },
      { id: 'm-ativa', status: 'CONFIRMADA', canceladaEm: null, updatedAt: ANTES_DO_CORTE },
      { id: 'm-recente', status: 'CANCELADA', canceladaEm: DEPOIS_DO_CORTE, updatedAt: DEPOIS_DO_CORTE },
    ]);

    await expect(service.verificar(AGORA, 90)).resolves.toEqual({ apagados: 1 });

    expect(prisma.documentoPessoa.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['d1'] } } });
  });

  it('continua da última página (cursor por id) até acabar', async () => {
    const pagina = Array.from({ length: 200 }, (_, i) => doc(`d${String(i).padStart(3, '0')}`, `U:u${i}`));
    prisma.documentoPessoa.findMany.mockResolvedValueOnce(pagina).mockResolvedValueOnce([doc('d999', 'U:ux')]);

    await expect(service.verificar(AGORA, 90)).resolves.toEqual({ apagados: 201 });

    expect(prisma.documentoPessoa.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ where: { updatedAt: { lt: CORTE }, id: { gt: 'd199' } } }),
    );
  });
});
