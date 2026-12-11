import { describe, expect, test } from "vitest";
import { calcularTabela, rodadasDosJogos, vencedor } from "./tabela";
import type { Jogo } from "./tipos";

let n = 0;
function jogo(rodada: number, mandante: string, gm: number | undefined, gv: number | undefined, visitante: string, dataISO = `2026-10-0${rodada}`): Jogo {
  n += 1;
  return { id: `j${n}`, rodada, dataISO, horario: "19h", local: "Ginásio", mandante, visitante, golsMandante: gm ?? null, golsVisitante: gv ?? null, penaltis: null };
}

describe("calcularTabela", () => {
  test("vitória vale 3, empate 1, e conta jogos, gols e saldo", () => {
    const [a, b] = calcularTabela(["A", "B"], [jogo(1, "A", 3, 1, "B"), jogo(2, "B", 2, 2, "A")]);
    expect(a).toMatchObject({ equipe: "A", posicao: 1, pontos: 4, jogos: 2, vitorias: 1, empates: 1, derrotas: 0, golsPro: 5, golsContra: 3, saldo: 2 });
    expect(b).toMatchObject({ equipe: "B", posicao: 2, pontos: 1, jogos: 2, vitorias: 0, empates: 1, derrotas: 1, golsPro: 3, golsContra: 5, saldo: -2 });
  });

  test("aproveitamento é a porcentagem dos pontos possíveis, arredondada", () => {
    const [a] = calcularTabela(["A", "B"], [jogo(1, "A", 3, 1, "B"), jogo(2, "B", 2, 2, "A")]);
    expect(a.aproveitamento).toBe(67);
  });

  test("jogo sem placar não conta e equipe sem jogos aparece zerada", () => {
    const tabela = calcularTabela(["A", "B", "C"], [jogo(1, "A", undefined, undefined, "B")]);
    expect(tabela.every((l) => l.jogos === 0 && l.pontos === 0 && l.aproveitamento === 0)).toBe(true);
    expect(tabela.map((l) => l.equipe)).toEqual(["A", "B", "C"]);
  });

  test("desempate: pontos, depois vitórias, depois saldo, depois gols pró, depois nome", () => {
    // C e B: 3 pontos e 1 vitória cada; C tem saldo maior.
    const tabela = calcularTabela(["A", "B", "C", "D"], [jogo(1, "B", 1, 0, "A"), jogo(1, "C", 4, 0, "D"), jogo(2, "A", 0, 0, "D")]);
    expect(tabela.map((l) => l.equipe)).toEqual(["C", "B", "A", "D"]);
  });

  test("últimos jogos em ordem de data, o mais recente por último, no máximo 5", () => {
    const jogos = [
      jogo(3, "A", 0, 1, "B", "2026-10-03"),
      jogo(1, "A", 2, 0, "B", "2026-10-01"),
      jogo(2, "A", 1, 1, "B", "2026-10-02"),
    ];
    expect(calcularTabela(["A", "B"], jogos).find((l) => l.equipe === "A")?.ultimos).toEqual(["V", "E", "D"]);
  });
});

describe("rodadasDosJogos", () => {
  test("agrupa por rodada em ordem crescente", () => {
    const r = rodadasDosJogos([jogo(2, "A", 1, 0, "B"), jogo(1, "C", 1, 0, "D"), jogo(1, "A", 1, 0, "C")]);
    expect(r.map((x) => x.rodada)).toEqual([1, 2]);
    expect(r[0].jogos).toHaveLength(2);
  });
});

describe("vencedor", () => {
  test("quem fez mais gols; no empate, quem fez mais pênaltis; sem placar, ninguém", () => {
    expect(vencedor(jogo(1, "A", 3, 2, "B"))).toBe("A");
    expect(vencedor({ ...jogo(1, "A", 2, 2, "B"), penaltis: { mandante: 3, visitante: 4 } })).toBe("B");
    expect(vencedor(jogo(1, "A", 1, 1, "B"))).toBeUndefined();
    expect(vencedor(jogo(1, "A", undefined, undefined, "B"))).toBeUndefined();
  });
});
