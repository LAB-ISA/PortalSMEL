import type { Jogo } from "./tipos";

export type ResultadoJogo = "V" | "E" | "D";

export interface LinhaTabela {
  posicao: number;
  equipe: string;
  pontos: number;
  jogos: number;
  vitorias: number;
  empates: number;
  derrotas: number;
  golsPro: number;
  golsContra: number;
  saldo: number;
  /** Porcentagem dos pontos possíveis (0 a 100, arredondada). */
  aproveitamento: number;
  /** Últimos jogos (até 5), do mais antigo para o mais recente. */
  ultimos: ResultadoJogo[];
}

function temPlacar(j: Jogo): j is Jogo & { golsMandante: number; golsVisitante: number } {
  return j.golsMandante !== undefined && j.golsVisitante !== undefined;
}

/**
 * Tabela de um grupo calculada a partir dos jogos: vitória 3 pontos, empate 1. Jogo sem placar não conta.
 * Desempate: pontos, vitórias, saldo, gols pró e nome.
 */
export function calcularTabela(equipes: string[], jogos: Jogo[]): LinhaTabela[] {
  const linhas = new Map<string, Omit<LinhaTabela, "posicao" | "aproveitamento" | "ultimos"> & { historico: { dataISO: string; r: ResultadoJogo }[] }>();
  for (const equipe of equipes) {
    linhas.set(equipe, { equipe, pontos: 0, jogos: 0, vitorias: 0, empates: 0, derrotas: 0, golsPro: 0, golsContra: 0, saldo: 0, historico: [] });
  }

  for (const j of jogos.filter(temPlacar)) {
    for (const [equipe, pro, contra] of [
      [j.mandante, j.golsMandante, j.golsVisitante],
      [j.visitante, j.golsVisitante, j.golsMandante],
    ] as const) {
      const l = linhas.get(equipe);
      if (!l) continue;
      const r: ResultadoJogo = pro > contra ? "V" : pro === contra ? "E" : "D";
      l.jogos += 1;
      l.golsPro += pro;
      l.golsContra += contra;
      l.saldo = l.golsPro - l.golsContra;
      if (r === "V") l.vitorias += 1;
      else if (r === "E") l.empates += 1;
      else l.derrotas += 1;
      l.pontos = l.vitorias * 3 + l.empates;
      l.historico.push({ dataISO: j.dataISO, r });
    }
  }

  return [...linhas.values()]
    .sort(
      (a, b) =>
        b.pontos - a.pontos || b.vitorias - a.vitorias || b.saldo - a.saldo || b.golsPro - a.golsPro || a.equipe.localeCompare(b.equipe, "pt-BR"),
    )
    .map(({ historico, ...l }, i) => ({
      ...l,
      posicao: i + 1,
      aproveitamento: l.jogos === 0 ? 0 : Math.round((l.pontos / (l.jogos * 3)) * 100),
      ultimos: [...historico].sort((a, b) => a.dataISO.localeCompare(b.dataISO)).slice(-5).map((h) => h.r),
    }));
}

/** Jogos agrupados por rodada, em ordem crescente de rodada (e de data e horário dentro dela). */
export function rodadasDosJogos(jogos: Jogo[]): { rodada: number; jogos: Jogo[] }[] {
  const porRodada = new Map<number, Jogo[]>();
  for (const j of jogos) porRodada.set(j.rodada, [...(porRodada.get(j.rodada) ?? []), j]);
  return [...porRodada.entries()]
    .sort(([a], [b]) => a - b)
    .map(([rodada, lista]) => ({
      rodada,
      jogos: lista.sort((a, b) => a.dataISO.localeCompare(b.dataISO) || a.horario.localeCompare(b.horario)),
    }));
}

/** Quem venceu o jogo: mais gols; no empate, mais pênaltis. Sem placar ou empate sem pênaltis, ninguém. */
export function vencedor(j: Jogo): string | undefined {
  if (!temPlacar(j)) return undefined;
  if (j.golsMandante !== j.golsVisitante) return j.golsMandante > j.golsVisitante ? j.mandante : j.visitante;
  if (j.penaltis && j.penaltis.mandante !== j.penaltis.visitante) return j.penaltis.mandante > j.penaltis.visitante ? j.mandante : j.visitante;
  return undefined;
}
