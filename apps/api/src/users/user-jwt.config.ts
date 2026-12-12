import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SEGREDO_DE_EXEMPLO } from '../admin-auth/admin-jwt.config';

/**
 * Segredo dos tokens do cidadão. Mesma regra do painel (ver resolveAdminJwtSecret): sem segredo válido a API não sobe,
 * a não ser nos testes automatizados (NODE_ENV=test).
 */
export function resolveUserJwtSecret(
  configService: ConfigService,
  logger?: Logger,
): string {
  const userSecret = (
    configService.get<string>('USER_JWT_SECRET') ||
    configService.get<string>('JWT_SECRET') ||
    ''
  ).trim();
  const adminSecret = (
    configService.get<string>('ADMIN_JWT_SECRET') || ''
  ).trim();

  if (userSecret.length >= 32 && !SEGREDO_DE_EXEMPLO.test(userSecret)) {
    if (adminSecret && userSecret === adminSecret) {
      throw new Error(
        'USER_JWT_SECRET/JWT_SECRET deve ser diferente de ADMIN_JWT_SECRET.',
      );
    }
    return userSecret;
  }

  if (configService.get<string>('NODE_ENV') === 'test') {
    logger?.warn('USER_JWT_SECRET ausente: usando a chave dos testes automatizados.');
    return 'test-only-user-jwt-secret-32chars-minimo:user';
  }

  throw new Error(
    'JWT_SECRET (ou USER_JWT_SECRET) obrigatório, com no mínimo 32 caracteres e diferente do exemplo do .env.example (gere com `openssl rand -hex 32`).',
  );
}
