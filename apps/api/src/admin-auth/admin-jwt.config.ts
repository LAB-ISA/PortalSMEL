import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const DEFAULT_ADMIN_NAME = 'Administrador Festival de Verão';

/** Valor de exemplo do .env.example: está no repositório, então nunca vale como segredo. */
export const SEGREDO_DE_EXEMPLO = /^substitua_por/i;

/**
 * Segredo dos tokens do painel. Sem ele (ou com menos de 32 caracteres, ou com o valor de exemplo) a API não sobe,
 * qualquer que seja o NODE_ENV: uma chave fixa no código deixaria qualquer pessoa assinar um token de admin. A única
 * exceção são os testes automatizados (NODE_ENV=test).
 */
export function resolveAdminJwtSecret(
  configService: ConfigService,
  logger?: Logger,
): string {
  const secret = (configService.get<string>('ADMIN_JWT_SECRET') || '').trim();

  if (secret.length >= 32 && !SEGREDO_DE_EXEMPLO.test(secret)) {
    return secret;
  }

  if (configService.get<string>('NODE_ENV') === 'test') {
    logger?.warn('ADMIN_JWT_SECRET ausente: usando a chave dos testes automatizados.');
    return 'test-only-admin-jwt-secret-32chars-minimo:admin';
  }

  throw new Error(
    'ADMIN_JWT_SECRET obrigatório, com no mínimo 32 caracteres e diferente do exemplo do .env.example (gere com `openssl rand -hex 32`).',
  );
}

export function resolveBootstrapAdminEmail(configService: ConfigService): string {
  const rawEmail = (
    configService.get<string>('ADMIN_INITIAL_EMAIL') ||
    'admin@saquarema.rj.gov.br'
  )
    .trim()
    .toLowerCase();

  return rawEmail || 'admin@saquarema.rj.gov.br';
}

export function resolveBootstrapAdminName(configService: ConfigService): {
  nome: string;
  definidoNaEnv: boolean;
} {
  const rawName = (configService.get<string>('ADMIN_INITIAL_NAME') || '').trim();
  if (rawName.length >= 3) {
    return { nome: rawName, definidoNaEnv: true };
  }
  return { nome: DEFAULT_ADMIN_NAME, definidoNaEnv: false };
}
