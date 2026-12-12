import { sessaoEncerrada } from './sessao-encerrada.util';

describe('sessaoEncerrada', () => {
  const t = new Date('2026-12-10T12:00:00Z');
  const s = Math.floor(t.getTime() / 1000);

  it('sem marcos, a sessão vale', () => {
    expect(sessaoEncerrada(s, null, undefined)).toBe(false);
  });

  it('usa o marco mais recente', () => {
    expect(sessaoEncerrada(s - 10, new Date('2026-01-01T00:00:00Z'), t)).toBe(true);
    expect(sessaoEncerrada(s, new Date('2026-01-01T00:00:00Z'), t)).toBe(false);
  });

  it('token sem iat não vale quando há marco', () => {
    expect(sessaoEncerrada(undefined, t)).toBe(true);
  });
});
