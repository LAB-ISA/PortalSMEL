import {
  extrairIpRequisicao,
  rastrearPorIpEConta,
} from './throttle-tracker.util';

describe('throttle-tracker.util', () => {
  it('prioriza primeiro IP de req.ips quando trust proxy está ativo', () => {
    expect(extrairIpRequisicao({ ips: ['203.0.113.10'], ip: '127.0.0.1' })).toBe(
      '203.0.113.10',
    );
    expect(extrairIpRequisicao({ ip: '127.0.0.1' })).toBe('127.0.0.1');
    expect(extrairIpRequisicao({})).toBe('unknown');
  });

  it('combina IP e e-mail normalizado quando o payload possui email', () => {
    expect(
      rastrearPorIpEConta({
        ip: '127.0.0.1',
        body: { email: '  Marina.Costa@Email.com ' },
      }),
    ).toBe('127.0.0.1:marina.costa@email.com');
  });

  it('usa somente IP quando não há email no corpo', () => {
    expect(rastrearPorIpEConta({ ip: '127.0.0.1', body: {} })).toBe('127.0.0.1');
    expect(rastrearPorIpEConta({ ip: '127.0.0.1', body: { email: '   ' } })).toBe(
      '127.0.0.1',
    );
    expect(rastrearPorIpEConta({ ip: '127.0.0.1', body: { email: 123 } })).toBe(
      '127.0.0.1',
    );
  });
});
