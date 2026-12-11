import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { LiberadoSemTrocarSenha } from '../decorators/liberado-sem-trocar-senha.decorator';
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

  describe('troca de senha obrigatória', () => {
    class Rotas {
      listar() {}
      @LiberadoSemTrocarSenha()
      perfil() {}
    }
    const contexto = (metodo: keyof Rotas) =>
      ({ getHandler: () => Rotas.prototype[metodo], getClass: () => Rotas }) as unknown as ExecutionContext;
    const precisaTrocar = { id: 'g1', role: 'GESTOR_MODALIDADE', deveTrocarSenha: true };

    it('quem precisa trocar a senha não usa o painel: 403 com código TROCAR_SENHA', () => {
      try {
        guard.handleRequest(null, precisaTrocar, undefined, contexto('listar'));
        throw new Error('deveria ter recusado');
      } catch (e) {
        expect(e).toBeInstanceOf(ForbiddenException);
        expect((e as ForbiddenException).getResponse()).toMatchObject({ codigo: 'TROCAR_SENHA' });
      }
    });

    it('rotas liberadas (perfil e trocar a senha) passam', () => {
      expect(guard.handleRequest(null, precisaTrocar, undefined, contexto('perfil'))).toBe(precisaTrocar);
    });

    it('quem já trocou usa tudo', () => {
      const ok = { ...precisaTrocar, deveTrocarSenha: false };
      expect(guard.handleRequest(null, ok, undefined, contexto('listar'))).toBe(ok);
    });
  });
});
