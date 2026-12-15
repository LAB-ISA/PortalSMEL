import {
  BloqueioPorOrigem,
  exigirLoginLiberado,
  MAX_TENTATIVAS_CONTA,
  MAX_TENTATIVAS_ORIGEM,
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
    const atualizar = jest.fn().mockResolvedValue({ tentativasLogin: MAX_TENTATIVAS_CONTA - 1 });
    await registrarSenhaErrada(atualizar, AGORA);
    expect(atualizar).toHaveBeenCalledTimes(1);

    atualizar.mockClear().mockResolvedValueOnce({ tentativasLogin: MAX_TENTATIVAS_CONTA });
    atualizar.mockResolvedValueOnce({ tentativasLogin: 0 });
    await registrarSenhaErrada(atualizar, AGORA);
    expect(atualizar).toHaveBeenLastCalledWith({
      tentativasLogin: 0,
      loginBloqueadoAte: new Date(AGORA.getTime() + 15 * 60 * 1000),
    });
  });

  it('o limite da conta é alto (só segura ataque espalhado por muitos IPs)', () => {
    expect(MAX_TENTATIVAS_CONTA).toBeGreaterThanOrEqual(30);
  });

  it('login certo só grava quando havia tentativa ou bloqueio a zerar', async () => {
    const atualizar = jest.fn().mockResolvedValue({ tentativasLogin: 0 });
    await registrarLoginCerto({ tentativasLogin: 0, loginBloqueadoAte: null }, atualizar);
    expect(atualizar).not.toHaveBeenCalled();
    await registrarLoginCerto({ tentativasLogin: 2, loginBloqueadoAte: null }, atualizar);
    expect(atualizar).toHaveBeenCalledWith({ tentativasLogin: 0, loginBloqueadoAte: null });
  });
});

describe('bloqueio por conta + origem (IP)', () => {
  const MIN = 60_000;
  const errar = (b: BloqueioPorOrigem, conta: string, ip: string, vezes: number, agora = AGORA) => {
    for (let i = 0; i < vezes; i += 1) b.registrarErro(conta, ip, agora);
  };

  it('quem erra a senha 5 vezes fica bloqueado 15 minutos, só naquela conta e naquele IP', () => {
    const b = new BloqueioPorOrigem();
    errar(b, 'user:1', '10.0.0.1', MAX_TENTATIVAS_ORIGEM - 1);
    expect(() => b.exigirLiberado('user:1', '10.0.0.1', AGORA)).not.toThrow();

    errar(b, 'user:1', '10.0.0.1', 1);
    expect(() => b.exigirLiberado('user:1', '10.0.0.1', AGORA)).toThrow(expect.objectContaining({ status: 429 }));
    // A dona da conta, de outro lugar, continua entrando; e o mesmo IP em outra conta também.
    expect(() => b.exigirLiberado('user:1', '10.0.0.2', AGORA)).not.toThrow();
    expect(() => b.exigirLiberado('user:2', '10.0.0.1', AGORA)).not.toThrow();

    const depois = new Date(AGORA.getTime() + 15 * MIN + 1);
    expect(() => b.exigirLiberado('user:1', '10.0.0.1', depois)).not.toThrow();
  });

  it('login certo zera os erros daquele IP', () => {
    const b = new BloqueioPorOrigem();
    errar(b, 'user:1', '10.0.0.1', MAX_TENTATIVAS_ORIGEM - 1);
    b.limpar('user:1', '10.0.0.1');
    errar(b, 'user:1', '10.0.0.1', MAX_TENTATIVAS_ORIGEM - 1);
    expect(() => b.exigirLiberado('user:1', '10.0.0.1', AGORA)).not.toThrow();
  });

  it('erros esparsos vencem: depois de 15 minutos sem errar, a contagem recomeça', () => {
    const b = new BloqueioPorOrigem();
    errar(b, 'user:1', '10.0.0.1', MAX_TENTATIVAS_ORIGEM - 1);
    const depois = new Date(AGORA.getTime() + 16 * MIN);
    errar(b, 'user:1', '10.0.0.1', 1, depois);
    expect(() => b.exigirLiberado('user:1', '10.0.0.1', depois)).not.toThrow();
  });

  it('desbloquear a conta tira o bloqueio de todos os IPs dela, e só dela', () => {
    const b = new BloqueioPorOrigem();
    errar(b, 'user:1', '10.0.0.1', MAX_TENTATIVAS_ORIGEM);
    errar(b, 'user:1', '10.0.0.2', MAX_TENTATIVAS_ORIGEM);
    errar(b, 'user:10', '10.0.0.1', MAX_TENTATIVAS_ORIGEM);
    b.limparConta('user:1');
    expect(() => b.exigirLiberado('user:1', '10.0.0.1', AGORA)).not.toThrow();
    expect(() => b.exigirLiberado('user:1', '10.0.0.2', AGORA)).not.toThrow();
    expect(() => b.exigirLiberado('user:10', '10.0.0.1', AGORA)).toThrow(expect.objectContaining({ status: 429 }));
  });

  it('não cresce sem limite na memória', () => {
    const b = new BloqueioPorOrigem(100);
    for (let i = 0; i < 1000; i += 1) b.registrarErro(`user:${i}`, '10.0.0.1', AGORA);
    expect(b.tamanho).toBeLessThanOrEqual(100);
  });
});
