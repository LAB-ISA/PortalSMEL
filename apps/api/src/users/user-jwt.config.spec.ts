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
      'JWT_SECRET (ou USER_JWT_SECRET) obrigatório com no mínimo 32 caracteres em produção.',
    );
  });
});
