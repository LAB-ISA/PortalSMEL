import { HistoricoService, POR_PAGINA_HISTORICO } from './historico.service';

describe('HistoricoService', () => {
  let prisma: Record<string, any>;
  let service: HistoricoService;
  const admin = { id: 'a-1', nome: 'Ana Gestora' };

  beforeEach(() => {
    prisma = {
      acaoAdmin: {
        create: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      tipoDocumento: { findMany: jest.fn().mockResolvedValue([{ slug: 'rg', nome: 'RG' }]) },
    };
    service = new HistoricoService(prisma as never);
  });

  it('grava quem fez, o quê e em quem, cortando textos longos', async () => {
    await service.registrar(admin, { tipo: 'inscricao_cancelada', alvo: 'inscricao', alvoId: 'i-1', descricao: 'x'.repeat(600) });
    const data = prisma.acaoAdmin.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ adminId: 'a-1', adminNome: 'Ana Gestora', tipo: 'inscricao_cancelada', alvo: 'inscricao' });
    expect(data.descricao).toHaveLength(500);
  });

  it('falha ao gravar não derruba a ação que já foi feita', async () => {
    prisma.acaoAdmin.create.mockRejectedValueOnce(new Error('banco fora'));
    jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);
    await expect(
      service.registrar(admin, { tipo: 'fila_chamada', alvo: 'inscricao', alvoId: 'i-1', descricao: 'ok' }),
    ).resolves.toBeUndefined();
  });

  it('lista do mais novo para o mais antigo, com filtros e página', async () => {
    prisma.acaoAdmin.findMany
      .mockResolvedValueOnce([
        {
          id: 'h-1',
          tipo: 'documento_recusado',
          alvo: 'documento',
          alvoId: 'd-1',
          descricao: 'Recusou RG de Pedro: ilegível',
          adminId: 'a-1',
          adminNome: 'Ana Gestora',
          createdAt: new Date('2026-12-09T13:00:00Z'),
        },
      ])
      .mockResolvedValueOnce([{ adminId: 'a-1', adminNome: 'Ana Gestora' }]);
    prisma.acaoAdmin.count.mockResolvedValueOnce(51);
    const r = await service.listar({ tipo: 'documento_recusado', busca: ' Pedro ', pagina: 2 });
    expect(prisma.acaoAdmin.findMany.mock.calls[0][0]).toMatchObject({
      where: { tipo: 'documento_recusado', descricao: { contains: 'Pedro' } },
      skip: POR_PAGINA_HISTORICO,
      take: POR_PAGINA_HISTORICO,
    });
    expect(r).toMatchObject({ total: 51, pagina: 2, pessoas: [{ id: 'a-1', nome: 'Ana Gestora' }] });
    expect(r.itens[0]).toEqual({
      id: 'h-1',
      tipo: 'documento_recusado',
      alvo: 'documento',
      alvoId: 'd-1',
      descricao: 'Recusou RG de Pedro: ilegível',
      admin: 'Ana Gestora',
      adminId: 'a-1',
      quando: '2026-12-09T13:00:00.000Z',
    });
  });

  it('troca slug pelo nome do documento, mantendo a ordem', async () => {
    await expect(service.nomesDosTipos(['atestado', 'rg'])).resolves.toEqual(['atestado', 'RG']);
  });
});
