import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

interface PassportAuthInfo {
  name?: string;
  message?: string;
}

@Injectable()
export class UserJwtGuard extends AuthGuard('user-jwt') {
  override handleRequest<TUser = unknown>(
    err: unknown,
    user: TUser,
    info?: PassportAuthInfo,
  ): TUser {
    if (err) {
      if (err instanceof UnauthorizedException) {
        throw err;
      }
      throw new UnauthorizedException('Sessão inválida. Faça login novamente.');
    }

    if (!user) {
      if (info?.name === 'TokenExpiredError') {
        throw new UnauthorizedException(
          'Sua sessão expirou. Faça login novamente.',
        );
      }

      if (!info || info.message === 'No auth token') {
        throw new UnauthorizedException('Faça login para acessar sua conta.');
      }

      throw new UnauthorizedException(
        'Token de acesso inválido. Faça login novamente.',
      );
    }

    return user;
  }
}
