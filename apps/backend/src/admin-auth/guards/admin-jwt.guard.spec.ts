import { UnauthorizedException } from '@nestjs/common';
import { AdminJwtGuard } from './admin-jwt.guard';

describe('AdminJwtGuard', () => {
  const guard = new AdminJwtGuard();

  it('retorna o administrador quando autenticado', () => {
    const admin = { id: 'admin-1', role: 'ADMIN' };
    expect(guard.handleRequest(null, admin)).toBe(admin);
  });

  it('informa ausência de login quando nenhum token é enviado', () => {
    expect(() =>
      guard.handleRequest(null, false, { message: 'No auth token' }),
    ).toThrow(
      new UnauthorizedException(
        'Faça login no painel administrativo para continuar.',
      ),
    );
  });

  it('informa expiração de sessão quando o JWT expirou', () => {
    expect(() =>
      guard.handleRequest(null, false, { name: 'TokenExpiredError' }),
    ).toThrow(
      new UnauthorizedException(
        'Sua sessão expirou. Faça login novamente no painel administrativo.',
      ),
    );
  });

  it('informa token inválido quando assinatura ou formato falham', () => {
    expect(() =>
      guard.handleRequest(null, false, {
        name: 'JsonWebTokenError',
        message: 'invalid signature',
      }),
    ).toThrow(
      new UnauthorizedException(
        'Token de acesso inválido para o painel administrativo. Faça login novamente.',
      ),
    );
  });

  it('preserva UnauthorizedException lançada pela strategy e converte erros genéricos', () => {
    const customErr = new UnauthorizedException(
      'Sessão administrativa inválida.',
    );
    expect(() => guard.handleRequest(customErr, false)).toThrow(customErr);

    expect(() => guard.handleRequest(new Error('falha interna'), false)).toThrow(
      new UnauthorizedException(
        'Sessão administrativa inválida. Faça login novamente.',
      ),
    );
  });
});
