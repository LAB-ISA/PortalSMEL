import { describe, expect, it } from "vitest";
import { foraDaFaixa, hrefMatricula, idadeHoje, proximoPassoMatricula, situacaoTurma } from "./matricula";

describe("matrícula na tela", () => {
  it("situação da turma: fechada, lotada ou aberta", () => {
    expect(situacaoTurma({ matriculasAbertas: false, vagas: 10, inscritos: 0 })).toBe("fechada");
    expect(situacaoTurma({ matriculasAbertas: true, vagas: 10, inscritos: 10 })).toBe("lotada");
    expect(situacaoTurma({ matriculasAbertas: true, vagas: 10, inscritos: 9 })).toBe("aberta");
  });

  it("endereço da matrícula escapa os segmentos", () => {
    expect(hrefMatricula("surf", "a/b")).toBe("/matricula/surf/a%2Fb");
  });

  it("idade conta o aniversário exato", () => {
    const hoje = new Date(2027, 2, 10);
    expect(idadeHoje("2020-03-10", hoje)).toBe(7);
    expect(idadeHoje("2020-03-11", hoje)).toBe(6);
  });

  it("fora da faixa usa o mesmo texto da API", () => {
    const t = { idadeMinima: 7, idadeMaxima: 11 };
    expect(foraDaFaixa("Pedro", 6, t)).toBe("Pedro não tem a idade mínima da turma (7 anos).");
    expect(foraDaFaixa("Pedro", 12, t)).toBe("Pedro passa da idade máxima da turma (11 anos).");
    expect(foraDaFaixa("Pedro", 9, t)).toBeNull();
    expect(foraDaFaixa("Ana", 80, { idadeMinima: 60, idadeMaxima: null })).toBeNull();
  });

  it("próximo passo: vaga aberta na fila vem antes de tudo", () => {
    expect(proximoPassoMatricula({ status: "confirmada", filaConfirmarAte: "2027-03-12T12:00:00Z" }).urgente).toBe(true);
    expect(proximoPassoMatricula({ status: "pendente_documentos" })).toEqual({ titulo: "Envie os documentos que faltam", urgente: true });
    expect(proximoPassoMatricula({ status: "lista_espera", posicaoEspera: 3 }).titulo).toBe("Posição 3 na lista de espera");
    expect(proximoPassoMatricula({ status: "cancelada", filaConfirmarAte: "2027-03-12T12:00:00Z" }).titulo).toBe("Matrícula cancelada");
  });
});
