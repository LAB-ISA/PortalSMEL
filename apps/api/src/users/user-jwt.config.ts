import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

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
  const isProd = configService.get<string>('NODE_ENV') === 'production';

  if (userSecret.length >= 32) {
    if (adminSecret && userSecret === adminSecret) {
      throw new Error(
        'USER_JWT_SECRET/JWT_SECRET deve ser diferente de ADMIN_JWT_SECRET.',
      );
    }
    return userSecret;
  }

  if (isProd) {
    throw new Error(
      'JWT_SECRET (ou USER_JWT_SECRET) obrigatório com no mínimo 32 caracteres em produção.',
    );
  }

  const baseFallback =
    userSecret || 'dev-only-user-jwt-secret-change-me-32chars';

  logger?.warn(
    'JWT_SECRET/USER_JWT_SECRET não configurado (ou < 32 chars). Usando fallback exclusivo de desenvolvimento distinto do Admin.',
  );

  return `${baseFallback}:user`;
}
