import { MOTIVO_FILA, MOTIVO_PRAZO, PrazosService } from './prazos.service';

const AGORA = new Date('2027-01-10T12:00:00Z');
const HORA = 60 * 60 * 1000;

function inscricao(over: Record<string, unknown> = {}) {
  return {
    id: 'insc-1',
    protocolo: 'FV27-ABC',
    categoriaId: 'cat-1',
    status: 'PENDENTE_DOCUMENTOS',
    prazoEm: new Date(AGORA.getTime() - HORA),
    filaConfirmarAte: null,
    user: { email: 'marina@email.com', nomeCompleto: 'Marina' },
    categoria: { nome: 'Open', modalidade: { nome: 'Vôlei' } },
    ...over,
  };
}

describe('PrazosService', () => {
  let prisma: Record<string, any>;
  let estado: Record<string, jest.Mock>;
  let inscricoes: Record<string, jest.Mock>;
  let fila: Record<string, jest.Mock>;
  let mail: Record<string, jest.Mock>;
  let service: PrazosService;

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
      inscricao: {
        findMany: jest.fn().mockResolvedValueOnce([{ id: 'insc-1' }]).mockResolvedValue([]),
        findUniqueOrThrow: jest.fn().mockResolvedValue({ categoriaId: 'cat-1', status: 'PENDENTE_DOCUMENTOS' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      documentoPessoa: { findUnique: jest.fn() },
    };
    estado = { travarCategoria: jest.fn(), recalcular: jest.fn(), carregar: jest.fn().mockResolvedValue(inscricao()) };
    inscricoes = { encerrar: jest.fn(), recalcularDoDono: jest.fn() };
    fila = { preencherVagas: jest.fn().mockResolvedValue([{ inscricaoId: 'outra' }]), avisarPromovidos: jest.fn() };
    mail = { avisar: jest.fn() };
    service = new PrazosService(prisma as never, estado as never, inscricoes as never, fila as never, mail as never);
  });

  it('cancela a vencida com o motivo do prazo, passa a vaga para a fila e avisa', async () => {
    await expect(service.verificar(AGORA)).resolves.toEqual({ canceladas: 1, avisadas: 0 });
    expect(estado.travarCategoria).toHaveBeenCalledWith(prisma, 'cat-1');
    expect(inscricoes.encerrar).toHaveBeenCalledWith(prisma, 'insc-1', MOTIVO_PRAZO, AGORA);
    expect(fila.preencherVagas).toHaveBeenCalledWith(prisma, 'cat-1', AGORA);
    expect(mail.avisar).toHaveBeenCalledWith(expect.objectContaining({ assunto: 'Inscrição cancelada' }));
    expect(fila.avisarPromovidos).toHaveBeenCalledWith([{ inscricaoId: 'outra' }]);
  });

  it('vaga da fila não confirmada em 48 h: cancela com o motivo da fila', async () => {
    estado.carregar.mockResolvedValue(inscricao({ prazoEm: null, filaConfirmarAte: new Date(AGORA.getTime() - HORA) }));
    await service.verificar(AGORA);
    expect(inscricoes.encerrar).toHaveBeenCalledWith(prisma, 'insc-1', MOTIVO_FILA, AGORA);
  });

  it('em análise não expira, e outro processo que já resolveu não cancela de novo', async () => {
    estado.carregar.mockResolvedValue(inscricao({ status: 'EM_ANALISE' }));
    await expect(service.verificar(AGORA)).resolves.toEqual({ canceladas: 0, avisadas: 0 });
    estado.carregar.mockResolvedValue(inscricao({ prazoEm: new Date(AGORA.getTime() + HORA) }));
    prisma.inscricao.findMany.mockReset().mockResolvedValueOnce([{ id: 'insc-1' }]).mockResolvedValue([]);
    await expect(service.verificar(AGORA)).resolves.toEqual({ canceladas: 0, avisadas: 0 });
    expect(inscricoes.encerrar).not.toHaveBeenCalled();
    expect(mail.avisar).not.toHaveBeenCalled();
  });

  it('recalcula antes de avisar: se o documento chegou pelo perfil e saiu do prazo, não avisa', async () => {
    prisma.inscricao.findMany.mockReset().mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 'insc-1' }]);
    prisma.inscricao.findUniqueOrThrow.mockResolvedValue({ categoriaId: 'cat-1', status: 'EM_ANALISE' });
    await expect(service.verificar(AGORA)).resolves.toEqual({ canceladas: 0, avisadas: 0 });
    expect(estado.recalcular).toHaveBeenCalledWith(prisma, 'insc-1', AGORA);
    expect(prisma.inscricao.updateMany).not.toHaveBeenCalled();
    expect(mail.avisar).not.toHaveBeenCalled();
  });

  it('recalcula antes de cancelar: documento chegou pelo perfil e foi para análise, não cancela', async () => {
    estado.carregar.mockResolvedValue(inscricao({ status: 'EM_ANALISE' }));
    await expect(service.verificar(AGORA)).resolves.toEqual({ canceladas: 0, avisadas: 0 });
    expect(estado.recalcular).toHaveBeenCalledWith(prisma, 'insc-1', AGORA);
    expect(inscricoes.encerrar).not.toHaveBeenCalled();
  });

  it('avisa uma vez quando faltam menos de 24 h; se outro processo marcou antes, não manda', async () => {
    prisma.inscricao.findMany.mockReset().mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 'insc-1' }]);
    estado.carregar.mockResolvedValue(inscricao({ prazoEm: new Date(AGORA.getTime() + 5 * HORA) }));
    await expect(service.verificar(AGORA)).resolves.toEqual({ canceladas: 0, avisadas: 1 });
    expect(prisma.inscricao.updateMany).toHaveBeenCalledWith({ where: { id: 'insc-1', avisoPrazoEnviadoEm: null }, data: { avisoPrazoEnviadoEm: AGORA } });
    expect(mail.avisar).toHaveBeenCalledWith(expect.objectContaining({ assunto: 'Falta 1 dia para completar sua inscrição' }));

    mail.avisar.mockClear();
    prisma.inscricao.findMany.mockReset().mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 'insc-1' }]);
    prisma.inscricao.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.verificar(AGORA)).resolves.toEqual({ canceladas: 0, avisadas: 0 });
    expect(mail.avisar).not.toHaveBeenCalled();
  });

  it('antes da recusa: lista as inscrições da pessoa que podem voltar a pedir documento', async () => {
    prisma.inscricao.findMany.mockReset().mockResolvedValueOnce([{ id: 'insc-1' }, { id: 'insc-2' }]);
    await expect(service.inscricoesAntesDaRecusa('U:u1')).resolves.toEqual(['insc-1', 'insc-2']);
    expect(prisma.inscricao.findMany.mock.calls[0][0].where.status).toEqual({
      in: ['EM_ANALISE', 'CONFIRMADA', 'AGUARDANDO_EQUIPE', 'AGUARDANDO_AUTORIZACAO', 'PENDENTE_DOCUMENTOS'],
    });
  });

  it('documento recusado: avisa cada inscrição que ficou pedindo documento (inclusive a já pendente)', async () => {
    prisma.inscricao.findMany.mockReset().mockResolvedValueOnce([
      { id: 'insc-1', protocolo: 'P1', user: { email: 'a@b.com', nomeCompleto: 'Ana' } },
      { id: 'insc-2', protocolo: 'P2', user: { email: 'a@b.com', nomeCompleto: 'Ana' } },
    ]);
    await service.avisarRecusa({ escopo: 'PERFIL', motivoRecusa: 'Ilegível', tipo: { nome: 'Identidade' } }, ['insc-1', 'insc-2']);
    expect(prisma.inscricao.findMany.mock.calls[0][0].where).toEqual({ id: { in: ['insc-1', 'insc-2'] }, status: 'PENDENTE_DOCUMENTOS' });
    // A insc-2 já estava pendente por outro documento: também precisa saber deste.
    expect(mail.avisar).toHaveBeenCalledTimes(2);
    expect(mail.avisar.mock.calls[0][0].paragrafos[0]).toContain('Ilegível');
  });

  it('documento recusado que vale só para uma inscrição avisa só aquela inscrição', async () => {
    prisma.inscricao.findMany.mockReset().mockResolvedValueOnce([
      { id: 'insc-1', protocolo: 'P1', user: { email: 'a@b.com', nomeCompleto: 'Ana' } },
      { id: 'insc-2', protocolo: 'P2', user: { email: 'a@b.com', nomeCompleto: 'Ana' } },
    ]);
    await service.avisarRecusa({ escopo: 'insc-2', motivoRecusa: 'Sem assinatura', tipo: { nome: 'Termo' } }, ['insc-1', 'insc-2']);
    expect(mail.avisar).toHaveBeenCalledTimes(1);
    expect(mail.avisar.mock.calls[0][0].paragrafos[0]).toContain('P2');
  });

  it('sem inscrição antes da recusa, não consulta nem avisa', async () => {
    prisma.inscricao.findMany.mockReset();
    await service.avisarRecusa({ escopo: 'PERFIL', motivoRecusa: 'x', tipo: { nome: 'RG' } }, []);
    expect(prisma.inscricao.findMany).not.toHaveBeenCalled();
    expect(mail.avisar).not.toHaveBeenCalled();
  });
});
