import { ConfigService } from '@nestjs/config';
import { resolveAdminJwtSecret } from './admin-jwt.config';

function makeConfig(values: Record<string, string | undefined>): ConfigService {
  return { get: jest.fn((key: string) => values[key]) } as unknown as ConfigService;
}

describe('resolveAdminJwtSecret', () => {
  it('aceita segredo com 32 caracteres ou mais', () => {
    const secret = 'a'.repeat(32);
    expect(resolveAdminJwtSecret(makeConfig({ ADMIN_JWT_SECRET: secret }))).toBe(secret);
  });

  it('sem NODE_ENV e sem segredo, não sobe (não cai na chave fixa do código)', () => {
    expect(() => resolveAdminJwtSecret(makeConfig({}))).toThrow(/ADMIN_JWT_SECRET obrigatório/);
  });

  it('em desenvolvimento também exige o segredo', () => {
    expect(() => resolveAdminJwtSecret(makeConfig({ NODE_ENV: 'development', ADMIN_JWT_SECRET: 'curta' }))).toThrow(
      /ADMIN_JWT_SECRET obrigatório/,
    );
  });

  it('recusa o valor de exemplo do .env.example', () => {
    const exemplo = 'substitua_por_chave_secreta_admin_com_32_caracteres_ou_mais';
    expect(() => resolveAdminJwtSecret(makeConfig({ NODE_ENV: 'production', ADMIN_JWT_SECRET: exemplo }))).toThrow(
      /ADMIN_JWT_SECRET obrigatório/,
    );
  });

  it('só nos testes automatizados usa a chave de teste', () => {
    expect(resolveAdminJwtSecret(makeConfig({ NODE_ENV: 'test' }))).toMatch(/:admin$/);
  });
});
