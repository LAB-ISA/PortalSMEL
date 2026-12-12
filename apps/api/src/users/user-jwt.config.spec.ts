import { ConfigService } from '@nestjs/config';
import { resolveUserJwtSecret } from './user-jwt.config';

describe('resolveUserJwtSecret', () => {
  function makeConfig(values: Record<string, string | undefined>): ConfigService {
    return {
      get: jest.fn((key: string) => values[key]),
    } as unknown as ConfigService;
  }

  it('aceita JWT_SECRET em produção quando tiver >= 32 chars e for distinto de ADMIN_JWT_SECRET', () => {
    const secret = 'a'.repeat(32);
    const config = makeConfig({
      NODE_ENV: 'production',
      JWT_SECRET: secret,
      ADMIN_JWT_SECRET: 'b'.repeat(32),
    });

    expect(resolveUserJwtSecret(config)).toBe(secret);
  });

  it('rejeita quando JWT_SECRET/USER_JWT_SECRET for igual a ADMIN_JWT_SECRET', () => {
    const same = 'c'.repeat(32);
    const config = makeConfig({
      NODE_ENV: 'production',
      JWT_SECRET: same,
      ADMIN_JWT_SECRET: same,
    });

    expect(() => resolveUserJwtSecret(config)).toThrow(
      'USER_JWT_SECRET/JWT_SECRET deve ser diferente de ADMIN_JWT_SECRET.',
    );
  });

  it('exige >= 32 caracteres em produção', () => {
    const config = makeConfig({
      NODE_ENV: 'production',
      JWT_SECRET: 'curta',
    });

    expect(() => resolveUserJwtSecret(config)).toThrow(
      /JWT_SECRET \(ou USER_JWT_SECRET\) obrigatório/,
    );
  });

  it('sem NODE_ENV e sem segredo, não sobe (não cai na chave fixa do código)', () => {
    expect(() => resolveUserJwtSecret(makeConfig({}))).toThrow(/obrigatório/);
  });

  it('recusa o valor de exemplo do .env.example', () => {
    const exemplo = 'substitua_por_chave_secreta_user_distinta_com_32_caracteres_ou_mais';
    expect(() => resolveUserJwtSecret(makeConfig({ USER_JWT_SECRET: exemplo }))).toThrow(/obrigatório/);
  });

  it('só nos testes automatizados usa a chave de teste', () => {
    expect(resolveUserJwtSecret(makeConfig({ NODE_ENV: 'test' }))).toMatch(/:user$/);
  });
});
