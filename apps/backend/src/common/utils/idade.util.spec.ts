import {
  calcularIdadeEsportivaPorAno,
  calcularIdadeExataEmData,
} from './idade.util';

describe('idade.util', () => {
  it('deve calcular idade esportiva apenas pelo ano (atleta completando 18 no ano conta como 18)', () => {
    const nascDezembro2009 = new Date('2009-12-20T00:00:00.000Z');
    expect(calcularIdadeEsportivaPorAno(nascDezembro2009, 2027)).toBe(18);
  });

  it('deve calcular idade exata na data de início das inscrições (17 anos antes do aniversário, 18 no dia)', () => {
    const nasc = new Date('2009-12-20T00:00:00.000Z');

    expect(
      calcularIdadeExataEmData(nasc, new Date('2027-12-19T00:00:00.000Z')),
    ).toBe(17);

    expect(
      calcularIdadeExataEmData(nasc, new Date('2027-12-20T00:00:00.000Z')),
    ).toBe(18);
  });
});
