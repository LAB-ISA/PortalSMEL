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
