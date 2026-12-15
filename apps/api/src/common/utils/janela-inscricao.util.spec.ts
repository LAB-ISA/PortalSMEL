import {
  categoriaExigeModoMenorPadrao,
  estaComInscricoesEfetivamenteAbertas,
} from './janela-inscricao.util';

describe('janela-inscricao.util', () => {
  const agora = new Date('2026-12-15T12:00:00.000Z');

  it('deve retornar true quando inscricoesAbertas=true e sem datas limite', () => {
    expect(
      estaComInscricoesEfetivamenteAbertas(
        {
          inscricoesAbertas: true,
          inscricoesInicio: null,
          inscricoesFim: null,
        },
        agora,
      ),
    ).toBe(true);
  });

  it('deve retornar false quando inscricoesAbertas=false mesmo dentro da janela', () => {
    expect(
      estaComInscricoesEfetivamenteAbertas(
        {
          inscricoesAbertas: false,
          inscricoesInicio: new Date('2026-12-01T00:00:00.000Z'),
          inscricoesFim: new Date('2026-12-31T23:59:59.000Z'),
        },
        agora,
      ),
    ).toBe(false);
  });

  it('deve retornar false antes de inscricoesInicio e depois de inscricoesFim', () => {
    const inicio = new Date('2026-12-20T00:00:00.000Z');
    const fim = new Date('2026-12-10T23:59:59.000Z');

    expect(
      estaComInscricoesEfetivamenteAbertas(
        { inscricoesAbertas: true, inscricoesInicio: inicio, inscricoesFim: null },
        agora,
      ),
    ).toBe(false);

    expect(
      estaComInscricoesEfetivamenteAbertas(
        { inscricoesAbertas: true, inscricoesInicio: null, inscricoesFim: fim },
        agora,
      ),
    ).toBe(false);
  });

  it('deve identificar categorias exclusivamente menores (< 18) para abrir modo menor padrão', () => {
    expect(categoriaExigeModoMenorPadrao(12)).toBe(true);
    expect(categoriaExigeModoMenorPadrao(16)).toBe(true);
    expect(categoriaExigeModoMenorPadrao(18)).toBe(false);
    expect(categoriaExigeModoMenorPadrao(null)).toBe(false);
  });
});

describe('janela-inscricao.util com a abertura do evento', () => {
  const semDatas = { inscricoesAbertas: true, inscricoesInicio: null, inscricoesFim: null };
  const abreMeioDia = { inscricoesInicio: new Date('2026-12-20T12:00:00.000Z'), inscricoesFim: null };

  it('só o evento tem início: fechado antes, aberto no instante exato', () => {
    expect(estaComInscricoesEfetivamenteAbertas(semDatas, new Date('2026-12-20T11:59:00.000Z'), abreMeioDia)).toBe(false);
    expect(estaComInscricoesEfetivamenteAbertas(semDatas, new Date('2026-12-20T12:00:00.000Z'), abreMeioDia)).toBe(true);
  });

  it('vale o início mais tarde entre evento e categoria', () => {
    const categoria = { ...semDatas, inscricoesInicio: new Date('2026-12-20T14:00:00.000Z') };
    expect(estaComInscricoesEfetivamenteAbertas(categoria, new Date('2026-12-20T13:00:00.000Z'), abreMeioDia)).toBe(false);
    expect(estaComInscricoesEfetivamenteAbertas(categoria, new Date('2026-12-20T14:00:00.000Z'), abreMeioDia)).toBe(true);
  });

  it('vale o fim mais cedo entre evento e categoria; o instante exato do fim ainda conta', () => {
    const evento = { inscricoesInicio: null, inscricoesFim: new Date('2026-12-30T12:00:00.000Z') };
    const categoria = { ...semDatas, inscricoesFim: new Date('2026-12-31T12:00:00.000Z') };
    expect(estaComInscricoesEfetivamenteAbertas(categoria, new Date('2026-12-30T12:00:00.000Z'), evento)).toBe(true);
    expect(estaComInscricoesEfetivamenteAbertas(categoria, new Date('2026-12-30T12:00:00.001Z'), evento)).toBe(false);
  });

  it('categoria fechada à mão fica fechada mesmo dentro da janela do evento', () => {
    expect(
      estaComInscricoesEfetivamenteAbertas({ ...semDatas, inscricoesAbertas: false }, new Date('2026-12-21T00:00:00.000Z'), abreMeioDia),
    ).toBe(false);
  });

  it('sem datas no evento nem na categoria: aberto', () => {
    expect(
      estaComInscricoesEfetivamenteAbertas(semDatas, new Date('2026-12-21T00:00:00.000Z'), { inscricoesInicio: null, inscricoesFim: null }),
    ).toBe(true);
  });
});
