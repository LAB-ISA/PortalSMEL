import { UnauthorizedException } from '@nestjs/common';
import { UserJwtGuard } from './user-jwt.guard';

describe('UserJwtGuard', () => {
  const guard = new UserJwtGuard();

  it('retorna o usuário quando autenticado', () => {
    const user = { id: 'user-1', email: 'samuel@email.com' };
    expect(guard.handleRequest(null, user)).toBe(user);
  });

  it('informa ausência de login quando nenhum token é enviado', () => {
    expect(() =>
      guard.handleRequest(null, false, { message: 'No auth token' }),
    ).toThrow(new UnauthorizedException('Faça login para acessar sua conta.'));
  });

  it('informa expiração quando o JWT expirou', () => {
    expect(() =>
      guard.handleRequest(null, false, { name: 'TokenExpiredError' }),
    ).toThrow(
      new UnauthorizedException('Sua sessão expirou. Faça login novamente.'),
    );
  });

  it('informa token inválido quando assinatura ou formato falham', () => {
    expect(() =>
      guard.handleRequest(null, false, {
        name: 'JsonWebTokenError',
        message: 'jwt malformed',
      }),
    ).toThrow(
      new UnauthorizedException(
        'Token de acesso inválido. Faça login novamente.',
      ),
    );
  });

  it('preserva UnauthorizedException lançada pela strategy e converte erros genéricos', () => {
    const customErr = new UnauthorizedException('Sessão inválida.');
    expect(() => guard.handleRequest(customErr, false)).toThrow(customErr);

    expect(() => guard.handleRequest(new Error('falha'), false)).toThrow(
      new UnauthorizedException('Sessão inválida. Faça login novamente.'),
    );
  });
});
