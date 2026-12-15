import { describe, expect, test } from "vitest";
import { chaveNome, nomeNaClassificacao } from "@festival-de-verao/shared-types";
import { validarResultado } from "./resultados";
import type { Jogo, Resultado } from "./tipos";

function jogo(parcial: Partial<Jogo> = {}): Jogo {
  return { id: "j1", rodada: 1, dataISO: "2026-10-03", horario: "19h", local: "Ginásio", mandante: "A", visitante: "B", golsMandante: 1, golsVisitante: 0, penaltis: null, ...parcial };
}

function resultado(parcial: Partial<Resultado> = {}): Resultado {
  return {
    eventoSlug: "e",
    modalidadeSlug: "m",
    categoriaId: "c1",
    categoria: "Adulto",
    publicado: true,
    classificacao: [
      { posicao: 1, nome: "A" },
      { posicao: 2, nome: "B" },
    ],
    grupos: [{ nome: "Grupo A", equipes: ["A", "B"], classificados: 1, jogos: [jogo()] }],
    mataMata: [{ nome: "Final", jogos: [jogo({ id: "j2", rodada: 2 })] }],
    ...parcial,
  };
}

describe("validarResultado", () => {
  test("resultado completo e coerente não tem erro", () => {
    expect(validarResultado(resultado())).toEqual([]);
  });

  test("classificação final: nome obrigatório e sem repetir", () => {
    const erros = validarResultado(resultado({ classificacao: [{ posicao: 1, nome: " " }, { posicao: 2, nome: "B" }, { posicao: 3, nome: "b" }] }));
    expect(erros).toContain("Classificação final, 1º lugar: informe o nome.");
    expect(erros).toContain("Classificação final: “b” aparece mais de uma vez.");
  });

  test("grupo: nome, ao menos 2 equipes, sem repetir, classificados entre 1 e o total", () => {
    const erros = validarResultado(resultado({ grupos: [{ nome: "", equipes: ["A"], classificados: 3, jogos: [] }] }));
    expect(erros).toContain("Grupo 1: informe o nome do grupo.");
    expect(erros).toContain("Grupo 1: cadastre pelo menos 2 equipes.");
    expect(erros).toContain("Grupo 1: o número de classificados vai de 1 a 1.");
    const repetida = validarResultado(resultado({ grupos: [{ nome: "G", equipes: ["A", "A "], classificados: 1, jogos: [] }] }));
    expect(repetida).toContain("G: a equipe “A” aparece mais de uma vez.");
  });

  test("jogo do grupo: equipes diferentes e do próprio grupo", () => {
    const erros = validarResultado(resultado({ grupos: [{ nome: "G", equipes: ["A", "B"], classificados: 1, jogos: [jogo({ visitante: "A" }), jogo({ id: "j3", visitante: "Z" })] }] }));
    expect(erros).toContain("G, jogo 1: o mandante e o visitante precisam ser equipes diferentes.");
    expect(erros).toContain("G, jogo 2: “Z” não está no grupo.");
  });

  test("jogo: rodada inteira a partir de 1, data válida e horário", () => {
    const erros = validarResultado(resultado({ mataMata: [{ nome: "Final", jogos: [jogo({ rodada: 0, dataISO: "2026-02-31", horario: "" })] }] }));
    expect(erros).toContain("Final, jogo 1: a rodada precisa ser um número inteiro a partir de 1.");
    expect(erros).toContain("Final, jogo 1: informe uma data válida.");
    expect(erros).toContain("Final, jogo 1: informe o horário.");
  });

  test("placar: os dois lados ou nenhum, inteiros de 0 a 99", () => {
    const metade = validarResultado(resultado({ mataMata: [{ nome: "Final", jogos: [jogo({ golsVisitante: undefined })] }] }));
    expect(metade).toContain("Final, jogo 1: preencha os gols dos dois lados ou deixe o placar vazio.");
    const invalido = validarResultado(resultado({ mataMata: [{ nome: "Final", jogos: [jogo({ golsMandante: -1, golsVisitante: 2.5 })] }] }));
    expect(invalido).toContain("Final, jogo 1: os gols precisam ser números inteiros de 0 a 99.");
    expect(validarResultado(resultado({ mataMata: [{ nome: "Final", jogos: [jogo({ golsMandante: undefined, golsVisitante: undefined })] }] }))).toEqual([]);
  });

  test("pênaltis só em empate e sem empate nos pênaltis", () => {
    const semEmpate = validarResultado(resultado({ mataMata: [{ nome: "Final", jogos: [jogo({ penaltis: { mandante: 4, visitante: 3 } })] }] }));
    expect(semEmpate).toContain("Final, jogo 1: pênaltis só valem quando o jogo termina empatado.");
    const empatados = validarResultado(
      resultado({ mataMata: [{ nome: "Final", jogos: [jogo({ golsMandante: 1, golsVisitante: 1, penaltis: { mandante: 3, visitante: 3 } })] }] }),
    );
    expect(empatados).toContain("Final, jogo 1: a disputa de pênaltis precisa ter um vencedor.");
  });

  test("fase do mata-mata precisa de nome", () => {
    expect(validarResultado(resultado({ mataMata: [{ nome: " ", jogos: [] }] }))).toContain("Mata-mata, fase 1: informe o nome da fase.");
  });
});

describe("nomeNaClassificacao (nome da inscrição na classificação final)", () => {
  test("usa o nome da equipe, sem espaços nas pontas", () => {
    expect(nomeNaClassificacao({ nomeEquipe: " Bacaxá FC ", integrantes: [{ nomeCompleto: "Ana Souza", ordem: 1 }] })).toBe("Bacaxá FC");
  });

  test("sem nome de equipe, junta os integrantes na ordem com ' e ' (como a chave)", () => {
    expect(
      nomeNaClassificacao({
        nomeEquipe: null,
        integrantes: [
          { nomeCompleto: "Bia Lima", ordem: 2 },
          { nomeCompleto: "Ana Souza", ordem: 1 },
        ],
      }),
    ).toBe("Ana Souza e Bia Lima");
  });

  test("nome de equipe em branco vale como sem nome (individual: o nome do atleta)", () => {
    expect(nomeNaClassificacao({ nomeEquipe: "  ", integrantes: [{ nomeCompleto: "Marina Costa", ordem: 1 }] })).toBe("Marina Costa");
  });

  test("chaveNome ignora maiúsculas e espaços nas pontas", () => {
    expect(chaveNome("  Bacaxá FC ")).toBe(chaveNome("bacaxá fc"));
  });
});
