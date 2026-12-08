import { BadRequestException } from '@nestjs/common';
import { gerarSlug } from './slug.util';

describe('gerarSlug', () => {
  it('tira acentos, espaços e maiúsculas', () => {
    expect(gerarSlug('Vôlei de Praia 4x4', 120)).toBe('volei-de-praia-4x4');
  });

  it('corta no tamanho máximo sem deixar hífen no fim', () => {
    expect(gerarSlug('Canoa OC6 Mista', 10)).toBe('canoa-oc6');
  });

  it('recusa texto sem letra nem número', () => {
    expect(() => gerarSlug('  --- ', 120)).toThrow(BadRequestException);
  });
});
