import { hojeISO } from './hoje.util';

describe('hojeISO', () => {
  it('usa o dia de São Paulo: 02h30 UTC ainda é o dia anterior (23h30 em SP)', () => {
    expect(hojeISO(new Date('2027-01-10T02:30:00Z'))).toBe('2027-01-09');
  });

  it('a partir das 03h UTC já é o dia seguinte em SP', () => {
    expect(hojeISO(new Date('2027-01-10T03:00:00Z'))).toBe('2027-01-10');
  });

  it('sem argumento usa a hora atual', () => {
    expect(hojeISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
