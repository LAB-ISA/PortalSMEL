import { ligarClassificacao, preferidosDaChave, preferidosDaClassificacao } from './ligar-classificacao';

function insc(id: string, nomeEquipe: string | null, ...nomes: string[]) {
  return { id, nomeEquipe, integrantes: nomes.map((nomeCompleto, i) => ({ nomeCompleto, ordem: i + 1 })) };
}

describe('ligarClassificacao (colocação → inscrição confirmada da categoria)', () => {
  const findMany = jest.fn();
  const db = { inscricao: { findMany } } as never;

  beforeEach(() => findMany.mockReset());

  it('só procura entre as inscrições CONFIRMADA da categoria (cancelada depois perde a ligação ao salvar de novo)', async () => {
    findMany.mockResolvedValue([]);
    await ligarClassificacao(db, 'c-1', [{ posicao: 1, nome: 'Bacaxá FC' }]);
    expect(findMany.mock.calls[0][0].where).toEqual({ categoriaId: 'c-1', status: 'CONFIRMADA' });
  });

  it('liga pelo nome de exibição sem diferenciar maiúsculas e espaços; nome de fora fica sem inscricaoId', async () => {
    findMany.mockResolvedValue([insc('i-1', 'Bacaxá FC', 'Ana'), insc('i-2', null, 'Ana Souza', 'Bia Lima')]);
    const r = await ligarClassificacao(db, 'c-1', [
      { posicao: 1, nome: '  bacaxá fc ' },
      { posicao: 2, nome: 'Ana Souza e Bia Lima' },
      { posicao: 3, nome: 'Time convidado' },
    ]);
    expect(r).toEqual([
      { posicao: 1, nome: '  bacaxá fc ', inscricaoId: 'i-1' },
      { posicao: 2, nome: 'Ana Souza e Bia Lima', inscricaoId: 'i-2' },
      { posicao: 3, nome: 'Time convidado' },
    ]);
    expect(r[2]).not.toHaveProperty('inscricaoId');
  });

  it('dois inscritos com o mesmo nome de exibição: nenhum é ligado por nome', async () => {
    findMany.mockResolvedValue([insc('i-1', 'Tubarões'), insc('i-2', 'tubarões ')]);
    const r = await ligarClassificacao(db, 'c-1', [{ posicao: 1, nome: 'Tubarões' }]);
    expect(r[0]).not.toHaveProperty('inscricaoId');
  });

  it('preferidos (do chaveamento) valem antes da busca por nome, mesmo com homônimos', async () => {
    findMany.mockResolvedValue([insc('i-1', 'Tubarões'), insc('i-2', 'Tubarões')]);
    const r = await ligarClassificacao(db, 'c-1', [{ posicao: 1, nome: 'Tubarões' }], new Map([['tubarões', 'i-2']]));
    expect(r[0].inscricaoId).toBe('i-2');
  });

  it('preferido de inscrição que não está mais confirmada é ignorado (cancelada perde a ligação)', async () => {
    findMany.mockResolvedValue([insc('i-1', 'Tubarões')]);
    const r = await ligarClassificacao(db, 'c-1', [{ posicao: 1, nome: 'Gaivotas' }], new Map([['gaivotas', 'i-cancelada']]));
    expect(r[0]).not.toHaveProperty('inscricaoId');
  });

  it('preferidosDaClassificacao: as ligações já gravadas, pela chave do nome', () => {
    const m = preferidosDaClassificacao([
      { posicao: 1, nome: ' Tubarões ', inscricaoId: 'i-1' },
      { posicao: 2, nome: 'Convidado' },
    ]);
    expect([...m.entries()]).toEqual([['tubarões', 'i-1']]);
  });

  it('preferidosDaChave: homônimos pelo nome único da chave ("Lucas Silva (2)"); quem saiu da chave não entra', () => {
    const estrutura = { grupos: [{ participantes: ['pA', 'pB'] }], mataMata: null } as never;
    const m = preferidosDaChave(estrutura, [
      { id: 'pA', nome: 'Lucas Silva', inscricaoId: 'iA' },
      { id: 'pB', nome: 'Lucas Silva', inscricaoId: 'iB' },
      { id: 'pC', nome: 'Desistente', inscricaoId: 'iC' },
      { id: 'pD', nome: 'Convidado', inscricaoId: null },
    ]);
    expect([...m.entries()]).toEqual([
      ['lucas silva', 'iA'],
      ['lucas silva (2)', 'iB'],
    ]);
  });
});
