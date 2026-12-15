import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Bloqueio de login em duas camadas:
 * - por conta + origem (IP), em memória: MAX_TENTATIVAS_ORIGEM senhas erradas daquele IP naquela conta bloqueiam só esse
 *   par por BLOQUEIO_LOGIN_MIN minutos. Quem erra de propósito tranca a si mesmo, não a dona da conta;
 * - por conta, no banco: MAX_TENTATIVAS_CONTA senhas erradas seguidas, de qualquer lugar, bloqueiam a conta. É o freio
 *   do ataque espalhado por muitos IPs, alto o bastante para ninguém trancar a conta de outra pessoa por diversão.
 * Redefinir a senha desbloqueia a conta na hora. A API roda numa instância só (PM2), então a memória basta.
 */
export const MAX_TENTATIVAS_ORIGEM = 5;
export const MAX_TENTATIVAS_CONTA = 50;
export const BLOQUEIO_LOGIN_MIN = 15;
const BLOQUEIO_LOGIN_MS = BLOQUEIO_LOGIN_MIN * 60 * 1000;

export const MENSAGEM_LOGIN_BLOQUEADO =
  `Muitas tentativas com a senha errada. Espere ${BLOQUEIO_LOGIN_MIN} minutos ou redefina a senha pelo "Esqueci minha senha".`;

const bloqueado = () => new HttpException(MENSAGEM_LOGIN_BLOQUEADO, HttpStatus.TOO_MANY_REQUESTS);

interface RegistroOrigem {
  erros: number;
  /** Último erro (ms); depois de BLOQUEIO_LOGIN_MS sem errar, a contagem recomeça. */
  ultimoErro: number;
  bloqueadoAte: number;
}

/** Senhas erradas por conta + IP, em memória, com teto de entradas. */
export class BloqueioPorOrigem {
  private readonly registros = new Map<string, RegistroOrigem>();

  constructor(private readonly maxEntradas = 50_000) {}

  get tamanho(): number {
    return this.registros.size;
  }

  private chave(conta: string, ip: string | undefined): string {
    return `${conta}|${ip || 'desconhecido'}`;
  }

  exigirLiberado(conta: string, ip: string | undefined, agora: Date = new Date()): void {
    const r = this.registros.get(this.chave(conta, ip));
    if (r && r.bloqueadoAte > agora.getTime()) throw bloqueado();
  }

  registrarErro(conta: string, ip: string | undefined, agora: Date = new Date()): void {
    const chave = this.chave(conta, ip);
    const t = agora.getTime();
    const atual = this.registros.get(chave);
    const valido = atual && t - atual.ultimoErro < BLOQUEIO_LOGIN_MS && atual.bloqueadoAte <= t ? atual : undefined;
    const erros = (valido?.erros ?? 0) + 1;
    const registro: RegistroOrigem =
      erros >= MAX_TENTATIVAS_ORIGEM
        ? { erros: 0, ultimoErro: t, bloqueadoAte: t + BLOQUEIO_LOGIN_MS }
        : { erros, ultimoErro: t, bloqueadoAte: 0 };
    this.registros.delete(chave);
    this.registros.set(chave, registro);
    this.podar(t);
  }

  limpar(conta: string, ip: string | undefined): void {
    this.registros.delete(this.chave(conta, ip));
  }

  /** Senha redefinida ou desbloqueio pelo Atendimento: libera todos os IPs desta conta. */
  limparConta(conta: string): void {
    for (const chave of this.registros.keys()) {
      if (chave.startsWith(`${conta}|`)) this.registros.delete(chave);
    }
  }

  /** Tira o que venceu e, se ainda passar do teto, os mais antigos (o Map guarda a ordem de inserção). */
  private podar(t: number): void {
    if (this.registros.size <= this.maxEntradas) return;
    for (const [chave, r] of this.registros) {
      if (r.bloqueadoAte <= t && t - r.ultimoErro >= BLOQUEIO_LOGIN_MS) this.registros.delete(chave);
    }
    for (const chave of this.registros.keys()) {
      if (this.registros.size <= this.maxEntradas) break;
      this.registros.delete(chave);
    }
  }
}

/** Instância única da API (os serviços de login do portal e do painel usam chaves com prefixo diferente). */
export const bloqueioPorOrigem = new BloqueioPorOrigem();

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
    throw bloqueado();
  }
}

/**
 * Senha errada na conta: soma uma tentativa (incremento no banco, sem perder contagem entre pedidos ao mesmo tempo) e,
 * ao chegar em MAX_TENTATIVAS_CONTA, bloqueia e zera o contador. Devolve true quando bloqueou (para o alerta no log).
 */
export async function registrarSenhaErrada(atualizar: Atualizar, agora: Date = new Date()): Promise<boolean> {
  const { tentativasLogin } = await atualizar({ tentativasLogin: { increment: 1 } });
  if (tentativasLogin < MAX_TENTATIVAS_CONTA) return false;
  await atualizar({ tentativasLogin: 0, loginBloqueadoAte: new Date(agora.getTime() + BLOQUEIO_LOGIN_MS) });
  return true;
}

/** Login certo: zera o contador, só se havia algo a zerar (não grava no banco a cada login). */
export async function registrarLoginCerto(conta: EstadoLogin, atualizar: Atualizar): Promise<void> {
  if (conta.tentativasLogin > 0 || conta.loginBloqueadoAte) await atualizar({ ...DESBLOQUEAR_LOGIN });
}
