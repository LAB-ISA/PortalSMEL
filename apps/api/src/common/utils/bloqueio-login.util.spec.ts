import {
  exigirLoginLiberado,
  MAX_TENTATIVAS_LOGIN,
  registrarLoginCerto,
  registrarSenhaErrada,
} from './bloqueio-login.util';

const AGORA = new Date('2026-12-08T12:00:00Z');

describe('bloqueio de login por tentativas', () => {
  it('libera conta sem bloqueio ou com bloqueio vencido e barra a bloqueada (429)', () => {
    expect(() => exigirLoginLiberado({ tentativasLogin: 2, loginBloqueadoAte: null }, AGORA)).not.toThrow();
    expect(() =>
      exigirLoginLiberado({ tentativasLogin: 0, loginBloqueadoAte: new Date(AGORA.getTime() - 1) }, AGORA),
    ).not.toThrow();
    expect(() =>
      exigirLoginLiberado({ tentativasLogin: 0, loginBloqueadoAte: new Date(AGORA.getTime() + 1) }, AGORA),
    ).toThrow(expect.objectContaining({ status: 429 }));
  });

  it('abaixo do limite só soma; no limite bloqueia por 15 minutos e zera o contador', async () => {
    const atualizar = jest.fn().mockResolvedValue({ tentativasLogin: MAX_TENTATIVAS_LOGIN - 1 });
    await registrarSenhaErrada(atualizar, AGORA);
    expect(atualizar).toHaveBeenCalledTimes(1);

    atualizar.mockClear().mockResolvedValueOnce({ tentativasLogin: MAX_TENTATIVAS_LOGIN });
    atualizar.mockResolvedValueOnce({ tentativasLogin: 0 });
    await registrarSenhaErrada(atualizar, AGORA);
    expect(atualizar).toHaveBeenLastCalledWith({
      tentativasLogin: 0,
      loginBloqueadoAte: new Date(AGORA.getTime() + 15 * 60 * 1000),
    });
  });

  it('login certo só grava quando havia tentativa ou bloqueio a zerar', async () => {
    const atualizar = jest.fn().mockResolvedValue({ tentativasLogin: 0 });
    await registrarLoginCerto({ tentativasLogin: 0, loginBloqueadoAte: null }, atualizar);
    expect(atualizar).not.toHaveBeenCalled();
    await registrarLoginCerto({ tentativasLogin: 2, loginBloqueadoAte: null }, atualizar);
    expect(atualizar).toHaveBeenCalledWith({ tentativasLogin: 0, loginBloqueadoAte: null });
  });
});
