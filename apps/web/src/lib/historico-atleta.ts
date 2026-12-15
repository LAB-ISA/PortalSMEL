import type { ParticipacaoHistorico } from "@festival-de-verao/shared-types";

/** Funções da aba Minha conta › Meu histórico (participações confirmadas da pessoa e dos dependentes). */

export type PessoaHistorico = ParticipacaoHistorico["pessoa"];

/** Quem aparece no histórico, sem repetir, com a própria pessoa primeiro (para o filtro). */
export function pessoasDoHistorico(lista: ParticipacaoHistorico[]): PessoaHistorico[] {
  const vistas = new Map<string, PessoaHistorico>();
  for (const p of lista) if (!vistas.has(p.pessoa.id)) vistas.set(p.pessoa.id, p.pessoa);
  return [...vistas.values()].sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === "eu" ? -1 : 1));
}

/** `null` = todas as pessoas. */
export function filtrarPorPessoa(lista: ParticipacaoHistorico[], pessoaId: string | null): ParticipacaoHistorico[] {
  return pessoaId ? lista.filter((p) => p.pessoa.id === pessoaId) : lista;
}

/** Agrupa por ano do evento, do mais recente ao mais antigo, mantendo a ordem que veio da API dentro de cada ano. */
export function agruparPorAno(lista: ParticipacaoHistorico[]): { ano: number; itens: ParticipacaoHistorico[] }[] {
  const grupos = new Map<number, ParticipacaoHistorico[]>();
  for (const p of lista) grupos.set(p.evento.ano, [...(grupos.get(p.evento.ano) ?? []), p]);
  return [...grupos.entries()].sort(([a], [b]) => b - a).map(([ano, itens]) => ({ ano, itens }));
}

export function resumoHistorico(lista: ParticipacaoHistorico[]): { participacoes: number; presencas: number; podios: number } {
  return {
    participacoes: lista.length,
    presencas: lista.filter((p) => p.presenca === "PRESENTE").length,
    podios: lista.filter((p) => p.colocacao !== null && p.colocacao <= 3).length,
  };
}

export type TomColocacao = "ouro" | "prata" | "bronze" | "neutro";

export function rotuloColocacao(n: number | null): { texto: string; tom: TomColocacao } | null {
  if (n === null) return null;
  const tons: Record<number, TomColocacao> = { 1: "ouro", 2: "prata", 3: "bronze" };
  return { texto: `${n}º lugar`, tom: tons[n] ?? "neutro" };
}
