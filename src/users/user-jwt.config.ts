import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export function resolveUserJwtSecret(
  configService: ConfigService,
  logger?: Logger,
): string {
  const secret = (configService.get<string>('USER_JWT_SECRET') || '').trim();
  const isProd = configService.get<string>('NODE_ENV') === 'production';

  if (secret.length >= 32) {
    return secret;
  }

  if (isProd) {
    throw new Error(
      'USER_JWT_SECRET obrigatório com no mínimo 32 caracteres em produção.',
    );
  }

  const baseFallback =
    (configService.get<string>('JWT_SECRET') || '').trim() ||
    'dev-only-user-jwt-secret-change-me-32chars';

  logger?.warn(
    'USER_JWT_SECRET não configurado (ou < 32 chars). Usando fallback exclusivo de desenvolvimento distinto do Admin.',
  );

  return `${baseFallback}:user`;
}
