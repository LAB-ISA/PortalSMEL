import { DocumentoPessoaStatus } from '@prisma/client';
import { ehSaquarema, FilaEsperaService } from './fila-espera.service';

describe('FilaEsperaService', () => {
  let tx: Record<string, any>;
  let estado: Record<string, jest.Mock>;
  let mail: Record<string, jest.Mock>;
  let service: FilaEsperaService;
  const AGORA = new Date('2027-01-10T12:00:00Z');

  beforeEach(() => {
    tx = {
      modalidadeDocumento: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      documentoPessoa: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      inscricao: {
        findMany: jest.fn().mockResolvedValue([{ id: 'a', protocolo: 'P-A' }, { id: 'b', protocolo: 'P-B' }]),
        update: jest.fn(),
        count: jest.fn().mockResolvedValue(8),
      },
      categoria: { findUniqueOrThrow: jest.fn().mockResolvedValue({ limiteVagas: 10 }) },
    };
    estado = {
      registrar: jest.fn(),
      recalcular: jest.fn().mockResolvedValue({ anterior: 'AGUARDANDO_EQUIPE', novo: 'PENDENTE_DOCUMENTOS' }),
      carregar: jest.fn(),
    };
    mail = { avisar: jest.fn() };
    service = new FilaEsperaService({} as never, estado as never, mail as never);
  });

  it('ehSaquarema normaliza acento, maiúscula e espaços', () => {
    expect(ehSaquarema('Saquarema')).toBe(true);
    expect(ehSaquarema('  saquarema ')).toBe(true);
    expect(ehSaquarema('SAQUARÉMA')).toBe(true);
    expect(ehSaquarema('Araruama')).toBe(false);
    expect(ehSaquarema(null)).toBe(false);
  });

  it('tira da fila na ordem de chegada quando modalidade não exige comprovante de residência', async () => {
    const r = await service.promoverProximos(tx as never, 'cat-1', 2, AGORA);
    expect(tx.inscricao.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { categoriaId: 'cat-1', status: 'LISTA_ESPERA' },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: 2,
      }),
    );
    expect(tx.inscricao.update).toHaveBeenCalledWith({
      where: { id: 'a' },
      data: { status: 'AGUARDANDO_EQUIPE', filaConfirmarAte: new Date('2027-01-12T12:00:00Z'), prazoEm: null },
    });
    expect(estado.recalcular).toHaveBeenCalledTimes(2);
    expect(r).toEqual([
      { inscricaoId: 'a', protocolo: 'P-A', novoStatus: 'PENDENTE_DOCUMENTOS' },
      { inscricaoId: 'b', protocolo: 'P-B', novoStatus: 'PENDENTE_DOCUMENTOS' },
    ]);
  });

  it('prioriza equipe onde todos moram em Saquarema com comprovante aprovado', async () => {
    tx.modalidadeDocumento.findFirst.mockResolvedValue({
      tipo: { id: 'tipo-comp', reaproveitavel: true },
    });
    tx.inscricao.findMany.mockResolvedValue([
      {
        id: 'fora',
        protocolo: 'P-FORA',
        user: { cidade: 'Niterói' },
        integrantes: [{ userId: 'u-fora', dependenteId: null, cpf: '111', user: { cidade: 'Niterói' }, dependente: null }],
      },
      {
        id: 'saq',
        protocolo: 'P-SAQ',
        user: { cidade: 'Saquarema' },
        integrantes: [{ userId: 'u-saq', dependenteId: null, cpf: '222', user: { cidade: 'Saquarema' }, dependente: null }],
      },
    ]);
    tx.documentoPessoa.findMany.mockResolvedValue([
      { donoChave: 'U:u-saq', escopo: 'PERFIL', status: DocumentoPessoaStatus.APROVADO },
    ]);

    const r = await service.promoverProximos(tx as never, 'cat-1', 1, AGORA);
    expect(r.map((x) => x.inscricaoId)).toEqual(['saq']);
  });

  it('ativa trava de justiça quando 1º morador de Saquarema ainda tem comprovante EM_ANALISE', async () => {
    tx.modalidadeDocumento.findFirst.mockResolvedValue({
      tipo: { id: 'tipo-comp', reaproveitavel: true },
    });
    tx.inscricao.findMany.mockResolvedValue([
      {
        id: 'saq-1-analise',
        protocolo: 'P-1',
        user: { cidade: 'Saquarema' },
        integrantes: [{ userId: 'u-1', dependenteId: null, cpf: '111', user: { cidade: 'Saquarema' }, dependente: null }],
      },
      {
        id: 'saq-2-aprovado',
        protocolo: 'P-2',
        user: { cidade: 'Saquarema' },
        integrantes: [{ userId: 'u-2', dependenteId: null, cpf: '222', user: { cidade: 'Saquarema' }, dependente: null }],
      },
      {
        id: 'fora-1',
        protocolo: 'P-3',
        user: { cidade: 'Maricá' },
        integrantes: [{ userId: 'u-3', dependenteId: null, cpf: '333', user: { cidade: 'Maricá' }, dependente: null }],
      },
    ]);
    tx.documentoPessoa.findMany.mockResolvedValue([
      { donoChave: 'U:u-1', escopo: 'PERFIL', status: DocumentoPessoaStatus.EM_ANALISE },
      { donoChave: 'U:u-2', escopo: 'PERFIL', status: DocumentoPessoaStatus.APROVADO },
    ]);

    const r = await service.promoverProximos(tx as never, 'cat-1', 1, AGORA);
    // Trava segurou a vaga para conferência manual do 1º morador, impedindo o 2º de furar fila.
    expect(r).toEqual([]);
    expect(tx.inscricao.update).not.toHaveBeenCalled();
  });

  it('não promove com quantidade zero ou negativa', async () => {
    await expect(service.promoverProximos(tx as never, 'cat-1', 0)).resolves.toEqual([]);
    expect(tx.inscricao.findMany).not.toHaveBeenCalled();
  });

  it('preencherVagas promove só o que sobra de vaga', async () => {
    await service.preencherVagas(tx as never, 'cat-1', AGORA);
    expect(tx.inscricao.findMany.mock.calls[0][0].take).toBe(2);
    tx.inscricao.count.mockResolvedValue(10);
    tx.inscricao.findMany.mockClear();
    await service.preencherVagas(tx as never, 'cat-1', AGORA);
    expect(tx.inscricao.findMany).not.toHaveBeenCalled();
  });
});
