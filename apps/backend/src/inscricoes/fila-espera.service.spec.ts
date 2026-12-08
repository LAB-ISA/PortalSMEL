import { FilaEsperaService } from './fila-espera.service';

describe('FilaEsperaService', () => {
  let tx: Record<string, any>;
  let estado: Record<string, jest.Mock>;
  let mail: Record<string, jest.Mock>;
  let service: FilaEsperaService;
  const AGORA = new Date('2027-01-10T12:00:00Z');

  beforeEach(() => {
    tx = {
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

  it('tira da fila na ordem de chegada, reserva a vaga por 48 h e recalcula', async () => {
    const r = await service.promoverProximos(tx as never, 'cat-1', 2, AGORA);
    expect(tx.inscricao.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { categoriaId: 'cat-1', status: 'LISTA_ESPERA' }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: 2 }),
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
