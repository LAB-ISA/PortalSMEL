import { describe, expect, test } from "vitest";
import { lerTurma } from "./turma";

function form(campos: Record<string, string | string[]>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) for (const x of Array.isArray(v) ? v : [v]) f.append(k, x);
  return f;
}

const valido = {
  nome: " Sub-12 manhã ",
  diasSemana: ["terça", "quinta"],
  horario: "8h às 9h30",
  local: "Ginásio",
  faixaEtaria: "8 a 12 anos",
  idadeMinima: "8",
  idadeMaxima: "12",
  vagas: "20",
  matriculasAbertas: "on",
  documentos: ["identidade", "atestado", "identidade"],
};

describe("lerTurma", () => {
  test("lê o formulário válido, com textos aparados, documentos sem repetição e caixa marcada", () => {
    const r = lerTurma(form(valido));
    expect("dados" in r && r.dados).toEqual({
      nome: "Sub-12 manhã",
      diasSemana: ["terça", "quinta"],
      horario: "8h às 9h30",
      local: "Ginásio",
      faixaEtaria: "8 a 12 anos",
      idadeMinima: 8,
      idadeMaxima: 12,
      vagas: 20,
      matriculasAbertas: true,
      documentos: ["identidade", "atestado"],
    });
  });

  test("idades em branco viram null e caixa desmarcada fecha as matrículas", () => {
    const sem: Record<string, string | string[]> = { ...valido, idadeMinima: "", idadeMaxima: "" };
    delete sem.matriculasAbertas;
    const r = lerTurma(form(sem));
    expect("dados" in r && r.dados).toMatchObject({ idadeMinima: null, idadeMaxima: null, matriculasAbertas: false });
  });

  test("aponta cada campo com problema e guarda o que foi digitado", () => {
    const r = lerTurma(form({ ...valido, nome: "", diasSemana: ["feriado"], vagas: "0", idadeMinima: "15" }));
    expect("erros" in r && r.erros).toEqual({
      nome: "Informe o nome da turma.",
      diasSemana: "Escolha pelo menos um dia da semana.",
      vagas: "Informe as vagas (de 1 a 1000).",
      idadeMaxima: "A idade máxima não pode ser menor que a mínima.",
    });
    expect(r.valores.idadeMinima).toBe("15");
  });
});
