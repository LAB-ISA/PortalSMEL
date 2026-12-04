import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

interface PassportAuthInfo {
  name?: string;
  message?: string;
}

@Injectable()
export class AdminJwtGuard extends AuthGuard('admin-jwt') {
  override handleRequest<TUser = unknown>(
    err: unknown,
    user: TUser,
    info?: PassportAuthInfo,
  ): TUser {
    if (err) {
      if (err instanceof UnauthorizedException) {
        throw err;
      }
      throw new UnauthorizedException(
        'Sessão administrativa inválida. Faça login novamente.',
      );
    }

    if (!user) {
      if (info?.name === 'TokenExpiredError') {
        throw new UnauthorizedException(
          'Sua sessão expirou. Faça login novamente no painel administrativo.',
        );
      }

      if (!info || info.message === 'No auth token') {
        throw new UnauthorizedException(
          'Faça login no painel administrativo para continuar.',
        );
      }

      throw new UnauthorizedException(
        'Token de acesso inválido para o painel administrativo. Faça login novamente.',
      );
    }

    return user;
  }
}
