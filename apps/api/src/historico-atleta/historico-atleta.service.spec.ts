import { PrismaService } from '../prisma/prisma.service';
import { HistoricoAtletaService, type LinhaHistorico } from './historico-atleta.service';

function linha(parcial: {
  inscricaoId?: string;
  userId?: string | null;
  dependente?: { id: string; nomeCompleto: string } | null;
  nomeCompleto?: string;
  categoria?: string;
  presencaDia?: 'PENDENTE' | 'PRESENTE' | 'FALTOU';
  resultado?: { publicado: boolean; classificacao: unknown } | null;
  dataInicio?: string;
}): LinhaHistorico {
  return {
    userId: parcial.userId === undefined ? 'u-1' : parcial.userId,
    nomeCompleto: parcial.nomeCompleto ?? 'Marina Costa',
    dependente: parcial.dependente ?? null,
    inscricao: {
      id: parcial.inscricaoId ?? 'i-1',
      nomeEquipe: 'Unidos de Itaúna',
      presencaDia: parcial.presencaDia ?? 'PRESENTE',
      categoria: {
        nome: parcial.categoria ?? 'Adulto',
        modalidade: {
          nome: 'Futsal',
          evento: { slug: 'copa-de-futsal-2026', nome: 'Copa de Futsal 2026', dataInicio: new Date(`${parcial.dataInicio ?? '2026-03-14'}T00:00:00.000Z`) },
        },
        resultado: parcial.resultado === undefined ? null : parcial.resultado,
      },
    },
  } as LinhaHistorico;
}

describe('HistoricoAtletaService', () => {
  const findMany = jest.fn();
  const service = new HistoricoAtletaService({ integranteInscricao: { findMany } } as unknown as PrismaService);

  beforeEach(() => findMany.mockReset());

  it('só busca inscrições CONFIRMADA da própria pessoa ou de dependentes dela (dependente de outra conta não entra)', async () => {
    findMany.mockResolvedValue([]);
    await service.listar('u-1');
    expect(findMany.mock.calls[0][0].where).toEqual({
      inscricao: { status: 'CONFIRMADA' },
      OR: [{ userId: 'u-1' }, { dependente: { responsavelId: 'u-1' } }],
    });
  });

  it('pessoa: eu pela conta, dependente com o nome do dependente', async () => {
    findMany.mockResolvedValue([
      linha({}),
      linha({ inscricaoId: 'i-2', userId: null, dependente: { id: 'd-1', nomeCompleto: 'Theo Costa' }, nomeCompleto: 'Theo Costa' }),
    ]);
    const r = await service.listar('u-1');
    expect(r.map((p) => p.pessoa)).toEqual([
      { tipo: 'eu', id: 'u-1', nome: 'Marina Costa' },
      { tipo: 'dependente', id: 'd-1', nome: 'Theo Costa' },
    ]);
  });

  it('colocação só de resultado publicado e ligado a esta inscrição; despublicado some', async () => {
    const classificacao = [
      { posicao: 1, nome: 'Bacaxá FC', inscricaoId: 'outra' },
      { posicao: 2, nome: 'Unidos de Itaúna', inscricaoId: 'i-1' },
    ];
    findMany.mockResolvedValue([linha({ resultado: { publicado: true, classificacao } })]);
    expect((await service.listar('u-1'))[0].colocacao).toBe(2);

    findMany.mockResolvedValue([linha({ resultado: { publicado: false, classificacao } })]);
    expect((await service.listar('u-1'))[0].colocacao).toBeNull();

    findMany.mockResolvedValue([linha({ resultado: null })]);
    expect((await service.listar('u-1'))[0].colocacao).toBeNull();
  });

  it('mesma pessoa em duas categorias do mesmo evento: duas participações, cada uma com a sua colocação', async () => {
    findMany.mockResolvedValue([
      linha({ inscricaoId: 'i-1', categoria: 'Adulto', resultado: { publicado: true, classificacao: [{ posicao: 3, nome: 'x', inscricaoId: 'i-1' }] } }),
      linha({ inscricaoId: 'i-2', categoria: 'Veterano', resultado: { publicado: true, classificacao: [{ posicao: 1, nome: 'x', inscricaoId: 'i-2' }] } }),
    ]);
    const r = await service.listar('u-1');
    expect(r.map((p) => [p.categoria, p.colocacao])).toEqual([
      ['Adulto', 3],
      ['Veterano', 1],
    ]);
  });

  it('certificado só com presença; ano e data da prova vêm do início do evento; mais recente primeiro', async () => {
    findMany.mockResolvedValue([
      linha({ inscricaoId: 'antiga', presencaDia: 'FALTOU', dataInicio: '2025-01-10' }),
      linha({ inscricaoId: 'nova', presencaDia: 'PRESENTE', dataInicio: '2026-03-14' }),
    ]);
    const r = await service.listar('u-1');
    expect(r.map((p) => [p.inscricaoId, p.evento.ano, p.dataProva, p.certificado, p.presenca])).toEqual([
      ['nova', 2026, '2026-03-14', true, 'PRESENTE'],
      ['antiga', 2025, '2025-01-10', false, 'FALTOU'],
    ]);
  });
});
