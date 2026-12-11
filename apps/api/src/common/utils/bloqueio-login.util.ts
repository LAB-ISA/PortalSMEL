import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Bloqueio de login por conta: depois de MAX_TENTATIVAS_LOGIN senhas erradas seguidas, a conta fica BLOQUEIO_LOGIN_MIN
 * minutos sem entrar, mesmo com a senha certa. Complementa o limite por IP (Throttle), que não segura quem troca de IP.
 * Redefinir a senha desbloqueia na hora.
 */
export const MAX_TENTATIVAS_LOGIN = 5;
export const BLOQUEIO_LOGIN_MIN = 15;
const BLOQUEIO_LOGIN_MS = BLOQUEIO_LOGIN_MIN * 60 * 1000;

export const MENSAGEM_LOGIN_BLOQUEADO =
  `Muitas tentativas com a senha errada. Espere ${BLOQUEIO_LOGIN_MIN} minutos ou redefina a senha pelo "Esqueci minha senha".`;

export interface EstadoLogin {
  tentativasLogin: number;
  loginBloqueadoAte: Date | null;
}

/** Campos que o login precisa ler da conta (users e admin_users têm os mesmos). */
export const SELECT_BLOQUEIO_LOGIN = { tentativasLogin: true, loginBloqueadoAte: true } as const;

/** Dados que zeram o contador e tiram o bloqueio (login certo ou senha redefinida). */
export const DESBLOQUEAR_LOGIN = { tentativasLogin: 0, loginBloqueadoAte: null } as const;

type Atualizar = (data: {
  tentativasLogin: number | { increment: number };
  loginBloqueadoAte?: Date | null;
}) => Promise<{ tentativasLogin: number }>;

/** Conta bloqueada agora: responde 429 sem olhar a senha. */
export function exigirLoginLiberado(conta: EstadoLogin, agora: Date = new Date()): void {
  if (conta.loginBloqueadoAte && conta.loginBloqueadoAte > agora) {
    throw new HttpException(MENSAGEM_LOGIN_BLOQUEADO, HttpStatus.TOO_MANY_REQUESTS);
  }
}

/**
 * Senha errada: soma uma tentativa (incremento no banco, sem perder contagem entre pedidos ao mesmo tempo) e, ao chegar
 * no limite, bloqueia e zera o contador para a próxima rodada.
 */
export async function registrarSenhaErrada(atualizar: Atualizar, agora: Date = new Date()): Promise<void> {
  const { tentativasLogin } = await atualizar({ tentativasLogin: { increment: 1 } });
  if (tentativasLogin >= MAX_TENTATIVAS_LOGIN) {
    await atualizar({ tentativasLogin: 0, loginBloqueadoAte: new Date(agora.getTime() + BLOQUEIO_LOGIN_MS) });
  }
}

/** Login certo: zera o contador, só se havia algo a zerar (não grava no banco a cada login). */
export async function registrarLoginCerto(conta: EstadoLogin, atualizar: Atualizar): Promise<void> {
  if (conta.tentativasLogin > 0 || conta.loginBloqueadoAte) await atualizar({ ...DESBLOQUEAR_LOGIN });
}
