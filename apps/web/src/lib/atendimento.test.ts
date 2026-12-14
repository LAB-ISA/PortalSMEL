import type { PessoaAtendimento } from "@festival-de-verao/shared-types";
import { describe, expect, test } from "vitest";
import { acoesDaPessoa, confirmouExclusao, lerBuscaAtendimento, situacoesDaPessoa } from "./atendimento";

const pessoa = (extra: Partial<PessoaAtendimento> = {}): PessoaAtendimento => ({
  id: "u1",
  nomeCompleto: "Marina Costa",
  email: "marina.costa@email.com",
  cpfMascarado: "***.456.789-**",
  dataNascimento: "1990-05-17",
  telefone: null,
  emailConfirmado: true,
  semEmail: false,
  bloqueadaAte: null,
  criadaEm: "2026-11-30T10:00:00.000Z",
  inscricoesAtivas: 0,
  matriculasAtivas: 0,
  dependentes: 0,
  ...extra,
});

describe("atendimento", () => {
  test("lê a busca da URL: sem espaços nas pontas, até 150 caracteres; curta demais não busca", () => {
    expect(lerBuscaAtendimento({ busca: "  Marina " })).toEqual({ busca: "Marina", buscar: true });
    expect(lerBuscaAtendimento({ busca: "ab" })).toEqual({ busca: "ab", buscar: false });
    expect(lerBuscaAtendimento({})).toEqual({ busca: "", buscar: false });
    expect(lerBuscaAtendimento({ busca: ["a", "b"] })).toEqual({ busca: "", buscar: false });
    expect(lerBuscaAtendimento({ busca: "x".repeat(200) }).busca).toHaveLength(150);
  });

  test("situações: e-mail pendente, conta do balcão sem e-mail e login bloqueado", () => {
    expect(situacoesDaPessoa(pessoa())).toEqual([]);
    expect(situacoesDaPessoa(pessoa({ emailConfirmado: false })).map((s) => s.rotulo)).toEqual(["E-mail não confirmado"]);
    expect(situacoesDaPessoa(pessoa({ semEmail: true, emailConfirmado: true })).map((s) => s.rotulo)).toEqual(["Sem e-mail (balcão)"]);
    const [bloqueio] = situacoesDaPessoa(pessoa({ bloqueadaAte: "2026-12-14T13:45:00.000Z" }));
    expect(bloqueio.rotulo).toBe("Login bloqueado até 10:45");
  });

  test("ações: reenviar só com e-mail de verdade e não confirmado; desbloquear só se bloqueada", () => {
    expect(acoesDaPessoa(pessoa())).toEqual({ reenviar: false, desbloquear: false });
    expect(acoesDaPessoa(pessoa({ emailConfirmado: false }))).toEqual({ reenviar: true, desbloquear: false });
    expect(acoesDaPessoa(pessoa({ emailConfirmado: false, semEmail: true }))).toEqual({ reenviar: false, desbloquear: false });
    expect(acoesDaPessoa(pessoa({ bloqueadaAte: "2026-12-14T13:45:00.000Z" })).desbloquear).toBe(true);
  });

  test("a exclusão só segue com a palavra EXCLUIR (maiúsculas ou não)", () => {
    expect(confirmouExclusao("EXCLUIR")).toBe(true);
    expect(confirmouExclusao(" excluir ")).toBe(true);
    expect(confirmouExclusao("sim")).toBe(false);
    expect(confirmouExclusao("")).toBe(false);
  });
});
