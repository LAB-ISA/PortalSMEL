import { describe, expect, test } from "vitest";
import { gerarSenhaProvisoria, validarTrocaDeSenha } from "./senha";

describe("senha provisória", () => {
  test("tem 12 caracteres sem os que se confundem (0/O, 1/l/I) e muda a cada vez", () => {
    const a = gerarSenhaProvisoria();
    expect(a).toMatch(/^[A-HJ-NP-Za-km-z2-9]{12}$/);
    expect(gerarSenhaProvisoria()).not.toBe(a);
  });
});

describe("troca de senha", () => {
  test("aceita senha nova de 8+ caracteres, confirmada e diferente da atual", () => {
    expect(validarTrocaDeSenha({ atual: "Provisoria1", nova: "MinhaNova123", confirmacao: "MinhaNova123" })).toEqual({});
  });

  test("aponta cada problema no campo certo", () => {
    expect(validarTrocaDeSenha({ atual: "", nova: "curta", confirmacao: "outra" })).toEqual({
      senhaAtual: "Informe a senha atual.",
      novaSenha: "Use pelo menos 8 caracteres.",
      confirmacao: "As duas senhas não são iguais.",
    });
    expect(validarTrocaDeSenha({ atual: "Igualzinha1", nova: "Igualzinha1", confirmacao: "Igualzinha1" })).toEqual({
      novaSenha: "A senha nova precisa ser diferente da atual.",
    });
  });
});
