import { describe, expect, test } from "vitest";
import { mascararCpf, validarDadosPessoais } from "./conta";

const validos = { nome: "Marina Costa", email: "marina.costa@email.com", telefone: "(22) 99876-5432", cidade: "Saquarema" };

describe("mascararCpf", () => {
  test("mostra só os 3 primeiros e os 2 últimos dígitos", () => {
    expect(mascararCpf("123.456.789-00")).toBe("123.***.***-00");
    expect(mascararCpf("12345678900")).toBe("123.***.***-00");
  });

  test("CPF incompleto não é mostrado", () => {
    expect(mascararCpf("123")).toBe("***.***.***-**");
  });
});

describe("validarDadosPessoais", () => {
  test("dados corretos não têm erro", () => {
    expect(validarDadosPessoais(validos)).toEqual({});
  });

  test("nome precisa de nome e sobrenome", () => {
    expect(validarDadosPessoais({ ...validos, nome: "Marina" }).nome).toBe("Informe nome e sobrenome.");
    expect(validarDadosPessoais({ ...validos, nome: "   " }).nome).toBe("Informe nome e sobrenome.");
  });

  test("e-mail precisa ser válido", () => {
    expect(validarDadosPessoais({ ...validos, email: "marina@" }).email).toBe("Informe um e-mail válido.");
    expect(validarDadosPessoais({ ...validos, email: "" }).email).toBe("Informe um e-mail válido.");
  });

  test("telefone com DDD: 10 ou 11 dígitos", () => {
    expect(validarDadosPessoais({ ...validos, telefone: "22 3333-4444" })).toEqual({});
    expect(validarDadosPessoais({ ...validos, telefone: "99876-5432" }).telefone).toBe("Informe o telefone com DDD.");
  });

  test("cidade é obrigatória", () => {
    expect(validarDadosPessoais({ ...validos, cidade: " " }).cidade).toBe("Informe sua cidade.");
  });
});

import { dataBrParaIso, idadeEm, validarCadastro, validarCpf } from "./conta";

describe("validarCpf", () => {
  test("aceita CPF válido com ou sem máscara", () => {
    expect(validarCpf("529.982.247-25")).toBe(true);
    expect(validarCpf("39053344705")).toBe(true);
  });
  test("recusa repetidos, dígito errado e tamanho errado", () => {
    expect(validarCpf("111.111.111-11")).toBe(false);
    expect(validarCpf("529.982.247-26")).toBe(false);
    expect(validarCpf("5299822472")).toBe(false);
  });
});

describe("dataBrParaIso", () => {
  test("converte dd/mm/aaaa", () => {
    expect(dataBrParaIso("14/03/1996")).toBe("1996-03-14");
    expect(dataBrParaIso(" 01/01/2000 ")).toBe("2000-01-01");
  });
  test("recusa data inexistente ou fora do formato", () => {
    expect(dataBrParaIso("31/02/2000")).toBeNull();
    expect(dataBrParaIso("1996-03-14")).toBeNull();
    expect(dataBrParaIso("")).toBeNull();
  });
});

describe("idadeEm", () => {
  test("conta aniversário ainda não feito", () => {
    expect(idadeEm("2008-12-08", new Date(2026, 11, 7))).toBe(17);
    expect(idadeEm("2008-12-07", new Date(2026, 11, 7))).toBe(18);
  });
});

describe("validarCadastro", () => {
  const hoje = new Date(2026, 11, 7);
  const ok = { nome: "Marina Costa", email: "marina@email.com", cpf: "529.982.247-25", nascimento: "14/03/1996", senha: "festival2027" };

  test("dados válidos não têm erro", () => {
    expect(validarCadastro(ok, hoje)).toEqual({});
  });
  test("recusa menor de 18 com a mensagem certa", () => {
    expect(validarCadastro({ ...ok, nascimento: "08/12/2008" }, hoje).nascimento).toBe(
      "A conta é para maiores de 18 anos. Menores participam como dependentes.",
    );
  });
  test("recusa senha sem número", () => {
    expect(validarCadastro({ ...ok, senha: "festivalverao" }, hoje).senha).toBe(
      "A senha precisa ter 8 caracteres ou mais, com letras e números.",
    );
  });
  test("aponta cada campo inválido", () => {
    expect(validarCadastro({ nome: "Marina", email: "x", cpf: "123", nascimento: "99/99/9999", senha: "" }, hoje)).toEqual({
      nome: "Informe nome e sobrenome.",
      email: "Informe um e-mail válido.",
      cpf: "Informe um CPF válido.",
      nascimento: "Informe a data no formato dd/mm/aaaa.",
      senha: "A senha precisa ter 8 caracteres ou mais, com letras e números.",
    });
  });
});
