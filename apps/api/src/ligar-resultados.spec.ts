import { ligarResultados } from '../prisma/ligar-resultados';

function prismaFalso() {
  return {
    resultado: {
      findMany: jest.fn().mockResolvedValue([
        { categoriaId: 'c-1', categoria: { nome: 'Adulto', modalidade: { nome: 'Futsal' } }, classificacao: [{ posicao: 1, nome: 'Bacaxá FC' }, { posicao: 2, nome: 'Convidado' }] },
        { categoriaId: 'c-2', categoria: { nome: 'Sub-17', modalidade: { nome: 'Futsal' } }, classificacao: [] },
      ]),
      update: jest.fn().mockResolvedValue({}),
    },
    inscricao: {
      findMany: jest.fn().mockImplementation(({ where }: { where: { categoriaId: string } }) =>
        Promise.resolve(where.categoriaId === 'c-1' ? [{ id: 'i-1', nomeEquipe: 'Bacaxá FC', integrantes: [] }] : []),
      ),
    },
  };
}

describe('ligarResultados (script para os resultados lançados antes do histórico do atleta)', () => {
  it('na prévia conta o que ligaria por categoria e não grava nada', async () => {
    const prisma = prismaFalso();
    const resumo = await ligarResultados(prisma as never, false);
    expect(resumo).toEqual([
      { categoria: 'Futsal · Adulto', colocados: 2, ligados: 1 },
      { categoria: 'Futsal · Sub-17', colocados: 0, ligados: 0 },
    ]);
    expect(prisma.resultado.update).not.toHaveBeenCalled();
  });

  it('mantém a ligação já gravada (equipe renomeada) em vez de refazer só pelo nome', async () => {
    const prisma = prismaFalso();
    prisma.resultado.findMany.mockResolvedValue([
      { categoriaId: 'c-1', categoria: { nome: 'Adulto', modalidade: { nome: 'Futsal' }, chaveamento: null }, classificacao: [{ posicao: 1, nome: 'Bacaxá', inscricaoId: 'i-1' }] },
    ]);
    await ligarResultados(prisma as never, true);
    expect(prisma.resultado.update.mock.calls[0][0].data.classificacao).toEqual([{ posicao: 1, nome: 'Bacaxá', inscricaoId: 'i-1' }]);
  });

  it('com gravar, salva a classificação ligada de cada categoria', async () => {
    const prisma = prismaFalso();
    await ligarResultados(prisma as never, true);
    expect(prisma.resultado.update).toHaveBeenCalledWith({
      where: { categoriaId: 'c-1' },
      data: { classificacao: [{ posicao: 1, nome: 'Bacaxá FC', inscricaoId: 'i-1' }, { posicao: 2, nome: 'Convidado' }] },
    });
    expect(prisma.resultado.update).toHaveBeenCalledTimes(2);
  });
});
