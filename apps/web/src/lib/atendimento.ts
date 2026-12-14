import { BUSCA_ATENDIMENTO_MIN, type PessoaAtendimento } from "@festival-de-verao/shared-types";

/** Atendimento no painel: funções puras da tela (busca, situação da conta e o que dá para fazer por ela). */

type Busca = Record<string, string | string[] | undefined>;

/** Palavra que a pessoa do atendimento digita para excluir uma conta (não tem volta). */
export const PALAVRA_EXCLUSAO = "EXCLUIR";

export function lerBuscaAtendimento(sp: Busca): { busca: string; buscar: boolean } {
  const busca = typeof sp.busca === "string" ? sp.busca.trim().slice(0, 150) : "";
  return { busca, buscar: busca.length >= BUSCA_ATENDIMENTO_MIN };
}

export interface Situacao {
  rotulo: string;
  tom: "alerta" | "neutro";
}

const HORA = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });

export function situacoesDaPessoa(p: PessoaAtendimento): Situacao[] {
  const s: Situacao[] = [];
  if (p.semEmail) s.push({ rotulo: "Sem e-mail (balcão)", tom: "neutro" });
  else if (!p.emailConfirmado) s.push({ rotulo: "E-mail não confirmado", tom: "alerta" });
  if (p.bloqueadaAte) s.push({ rotulo: `Login bloqueado até ${HORA.format(new Date(p.bloqueadaAte))}`, tom: "alerta" });
  return s;
}

export function acoesDaPessoa(p: PessoaAtendimento): { reenviar: boolean; desbloquear: boolean } {
  return { reenviar: !p.semEmail && !p.emailConfirmado, desbloquear: Boolean(p.bloqueadaAte) };
}

export function confirmouExclusao(digitado: string): boolean {
  return digitado.trim().toUpperCase() === PALAVRA_EXCLUSAO;
}
