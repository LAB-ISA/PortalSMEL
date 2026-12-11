import { ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { LIBERADO_SEM_TROCAR_SENHA } from '../decorators/liberado-sem-trocar-senha.decorator';

interface PassportAuthInfo {
  name?: string;
  message?: string;
}

@Injectable()
export class AdminJwtGuard extends AuthGuard('admin-jwt') {
  private readonly reflector = new Reflector();

  override handleRequest<TUser = unknown>(
    err: unknown,
    user: TUser,
    info?: PassportAuthInfo,
    context?: ExecutionContext,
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

    // Senha provisória: até trocar, só o perfil e a troca de senha respondem (a regra vale na API, não só na tela).
    if ((user as { deveTrocarSenha?: boolean }).deveTrocarSenha && context) {
      const liberado = this.reflector.getAllAndOverride<boolean>(LIBERADO_SEM_TROCAR_SENHA, [
        context.getHandler(),
        context.getClass(),
      ]);
      if (!liberado) {
        throw new ForbiddenException({
          message: 'Troque a sua senha provisória para continuar.',
          codigo: 'TROCAR_SENHA',
        });
      }
    }

    return user;
  }
}
