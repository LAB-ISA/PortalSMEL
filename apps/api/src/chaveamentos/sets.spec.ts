import { MODELOS_SETS, placarDeSets, pontuarSets, validarSets, vencedorDoSet, type Placar, type RegrasSets } from '@festival-de-verao/shared-types';

const [volei, futevolei, beach] = MODELOS_SETS.map((m) => m.regras);
const zero: Placar = { a: 0, b: 0, desempate: null, finalizada: false };

/** Toca +1 uma vez para cada letra da sequência. */
const tocar = (regras: RegrasSets, inicio: Placar, sequencia: string): Placar =>
  [...sequencia].reduce<Placar>((p, lado) => pontuarSets(regras, p, lado as 'a' | 'b', 1) ?? p, inicio);

describe('partidas em sets', () => {
  it('fecha o set no vôlei só com dois de vantagem e no decisivo com 15', () => {
    expect(vencedorDoSet(volei, 0, { a: 21, b: 20 })).toBeNull();
    expect(vencedorDoSet(volei, 0, { a: 22, b: 20 })).toBe('a');
    expect(vencedorDoSet(volei, 2, { a: 15, b: 13 })).toBe('a');
    expect(vencedorDoSet(futevolei, 0, { a: 16, b: 18 })).toBe('b');
  });

  it('fecha o set do beach tennis em 6 com dois de vantagem ou em 7 x 6', () => {
    expect(vencedorDoSet(beach, 0, { a: 6, b: 5 })).toBeNull();
    expect(vencedorDoSet(beach, 0, { a: 7, b: 6 })).toBe('a');
    expect(vencedorDoSet(beach, 2, { a: 10, b: 9 })).toBeNull();
    expect(vencedorDoSet(beach, 2, { a: 10, b: 8 })).toBe('a');
  });

  it('o ponto que fecha o set guarda o set e abre o próximo; o −1 reabre', () => {
    const fechado = tocar(volei, zero, 'a'.repeat(21));
    expect(fechado).toMatchObject({ a: 1, b: 0, sets: [{ a: 21, b: 0 }], atual: { a: 0, b: 0 }, finalizada: false });
    expect(pontuarSets(volei, fechado, 'a', -1)).toMatchObject({ a: 0, b: 0, sets: [], atual: { a: 20, b: 0 } });
    expect(pontuarSets(volei, fechado, 'b', -1)).toBeNull();
  });

  it('com a partida decidida, não aceita mais ponto', () => {
    const fim = tocar(volei, zero, 'a'.repeat(42));
    expect(fim).toMatchObject({ a: 2, b: 0, atual: null });
    expect(pontuarSets(volei, fim, 'b', 1)).toBeNull();
    expect(validarSets(volei, { ...fim, finalizada: true })).toEqual([]);
  });

  it('recusa placar que não fecha, sobra de set e partida sem vencedor', () => {
    const final = (sets: [number, number][]) =>
      validarSets(
        volei,
        placarDeSets(
          volei,
          sets.map(([a, b]) => ({ a, b })),
        ),
      );
    expect(final([[21, 18], [19, 21], [15, 12]])).toEqual([]);
    expect(final([[25, 18], [21, 10]])).not.toEqual([]);
    expect(final([[21, 18]])).not.toEqual([]);
    expect(final([[21, 18], [21, 10], [15, 1]])).not.toEqual([]);
    expect(validarSets(volei, { a: 2, b: 0, sets: [], finalizada: true })).not.toEqual([]);
  });
});
