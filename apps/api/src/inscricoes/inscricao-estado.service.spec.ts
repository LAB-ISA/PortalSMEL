import { InscricaoEstadoService } from './inscricao-estado.service';

const DIA = 24 * 60 * 60 * 1000;
const AGORA = new Date('2027-01-10T12:00:00Z');

function inscricao(over: Record<string, unknown> = {}) {
  return {
    id: 'insc-1',
    status: 'AGUARDANDO_EQUIPE',
    prazoEm: new Date(AGORA.getTime() + 2 * DIA),
    filaConfirmarAte: null,
    categoria: {
      atletasMin: 2,
      modalidade: { documentos: [{ tipo: { id: 't-rg', slug: 'identidade', nome: 'Identidade', reaproveitavel: true, ativo: true } }] },
    },
    integrantes: [
      { userId: 'u1', dependenteId: null, cpf: '1', situacao: 'CONFIRMADO' },
      { userId: 'u2', dependenteId: null, cpf: '2', situacao: 'CONFIRMADO' },
    ],
    ...over,
  };
}

describe('InscricaoEstadoService.recalcular', () => {
  let tx: Record<string, any>;
  let service: InscricaoEstadoService;

  beforeEach(() => {
    tx = {
      inscricao: { findUnique: jest.fn().mockResolvedValue(inscricao()), update: jest.fn() },
      documentoPessoa: { findMany: jest.fn().mockResolvedValue([]) },
      inscricaoHistorico: { create: jest.fn() },
    };
    service = new InscricaoEstadoService({} as never);
  });

  it('equipe completa sem documentos: pendente de documentos, mantendo o prazo, e registra na linha do tempo', async () => {
    const r = await service.recalcular(tx as never, 'insc-1', AGORA);
    expect(r).toEqual({ anterior: 'AGUARDANDO_EQUIPE', novo: 'PENDENTE_DOCUMENTOS' });
    expect(tx.inscricao.update).toHaveBeenCalledWith({
      where: { id: 'insc-1' },
      data: { status: 'PENDENTE_DOCUMENTOS', prazoEm: inscricao().prazoEm },
    });
    expect(tx.inscricaoHistorico.create).toHaveBeenCalledWith({ data: { inscricaoId: 'insc-1', tipo: 'status', descricao: 'Faltam documentos' } });
  });

  it('busca só documentos do perfil e desta inscrição, dos donos certos', async () => {
    await service.recalcular(tx as never, 'insc-1', AGORA);
    expect(tx.documentoPessoa.findMany.mock.calls[0][0].where).toEqual({
      donoChave: { in: ['U:u1', 'U:u2'] },
      escopo: { in: ['PERFIL', 'insc-1'] },
    });
  });

  it('tudo em análise: para o prazo', async () => {
    tx.inscricao.findUnique.mockResolvedValue(inscricao({ status: 'PENDENTE_DOCUMENTOS' }));
    tx.documentoPessoa.findMany.mockResolvedValue([
      { id: 'd1', tipoId: 't-rg', escopo: 'PERFIL', status: 'EM_ANALISE', motivoRecusa: null, donoChave: 'U:u1' },
      { id: 'd2', tipoId: 't-rg', escopo: 'PERFIL', status: 'APROVADO', motivoRecusa: null, donoChave: 'U:u2' },
    ]);
    await service.recalcular(tx as never, 'insc-1', AGORA);
    expect(tx.inscricao.update).toHaveBeenCalledWith({
      where: { id: 'insc-1' },
      data: { status: 'EM_ANALISE', prazoEm: null, avisoPrazoEnviadoEm: null },
    });
  });

  it('esperando confirmar a vaga da fila: sem prazo', async () => {
    tx.inscricao.findUnique.mockResolvedValue(inscricao({ prazoEm: null, filaConfirmarAte: new Date(AGORA.getTime() + DIA) }));
    await service.recalcular(tx as never, 'insc-1', AGORA);
    expect(tx.inscricao.update.mock.calls[0][0].data.prazoEm).toBeNull();
  });

  it('nada mudou: não grava', async () => {
    tx.inscricao.findUnique.mockResolvedValue(inscricao({ integrantes: [inscricao().integrantes[0]] }));
    await service.recalcular(tx as never, 'insc-1', AGORA);
    expect(tx.inscricao.update).not.toHaveBeenCalled();
    expect(tx.inscricaoHistorico.create).not.toHaveBeenCalled();
  });
});
