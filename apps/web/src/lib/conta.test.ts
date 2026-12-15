import { describe, expect, test } from "vitest";
import { mascararCpf, validarDadosPessoais } from "./conta";

const validos = { nome: "Marina Costa", telefone: "(22) 99876-5432", cidade: "Saquarema", bairro: "", genero: "" as const };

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

  test("não pede mais e-mail (o e-mail não se edita aqui)", () => {
    expect(Object.keys(validarDadosPessoais(validos))).toEqual([]);
    expect("email" in validos).toBe(false);
  });

  test("telefone com DDD: 10 ou 11 dígitos", () => {
    expect(validarDadosPessoais({ ...validos, telefone: "22 3333-4444" })).toEqual({});
    expect(validarDadosPessoais({ ...validos, telefone: "99876-5432" }).telefone).toBe("Informe o telefone com DDD.");
  });

  test("cidade é obrigatória", () => {
    expect(validarDadosPessoais({ ...validos, cidade: " " }).cidade).toBe("Informe sua cidade.");
  });
});

import {
  aplicarMascaraCpf,
  aplicarMascaraData,
  aplicarMascaraTelefone,
  dataBrParaIso,
  idadeEm,
  validarCadastro,
  validarCpf,
} from "./conta";

describe("máscaras de entrada", () => {
  test("aplicarMascaraData formata progressivamente dd/mm/aaaa e descarta excedentes", () => {
    expect(aplicarMascaraData("")).toBe("");
    expect(aplicarMascaraData("28")).toBe("28");
    expect(aplicarMascaraData("2801")).toBe("28/01");
    expect(aplicarMascaraData("28012005")).toBe("28/01/2005");
    expect(aplicarMascaraData("28a01b200599")).toBe("28/01/2005");
  });

  test("aplicarMascaraCpf formata progressivamente 000.000.000-00", () => {
    expect(aplicarMascaraCpf("529")).toBe("529");
    expect(aplicarMascaraCpf("529982")).toBe("529.982");
    expect(aplicarMascaraCpf("529982247")).toBe("529.982.247");
    expect(aplicarMascaraCpf("52998224725")).toBe("529.982.247-25");
    expect(aplicarMascaraCpf("52998224725999")).toBe("529.982.247-25");
  });

  test("aplicarMascaraTelefone formata fixo (10) e celular (11)", () => {
    expect(aplicarMascaraTelefone("")).toBe("");
    expect(aplicarMascaraTelefone("22")).toBe("(22");
    expect(aplicarMascaraTelefone("229987")).toBe("(22) 9987");
    expect(aplicarMascaraTelefone("2233334444")).toBe("(22) 3333-4444");
    expect(aplicarMascaraTelefone("22998765432")).toBe("(22) 99876-5432");
  });
});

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
  test("converte dd/mm/aaaa e ddmmaaaa", () => {
    expect(dataBrParaIso("14/03/1996")).toBe("1996-03-14");
    expect(dataBrParaIso(" 01/01/2000 ")).toBe("2000-01-01");
    expect(dataBrParaIso("28012005")).toBe("2005-01-28");
  });
  test("recusa data inexistente ou fora do formato", () => {
    expect(dataBrParaIso("31/02/2000")).toBeNull();
    expect(dataBrParaIso("31022000")).toBeNull();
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
  test("recusa senha comum", () => {
    expect(validarCadastro({ ...ok, senha: "senha123" }, hoje).senha).toBe(
      "Essa senha é muito comum. Escolha outra, mais difícil de adivinhar.",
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

import { formatarDataIso, rotuloGenero, validarDependente } from "./conta";

describe("validarDependente", () => {
  const hoje = new Date(2026, 11, 7);
  const ok = { nome: "Theo Costa", cpf: "390.533.447-05", nascimento: "20/05/2016", genero: "" as const };

  test("aceita dados válidos", () => {
    expect(validarDependente(ok, hoje)).toEqual({});
  });
  test("recusa data futura", () => {
    expect(validarDependente({ ...ok, nascimento: "01/01/2030" }, hoje).nascimento).toBe("A data não pode ser no futuro.");
  });
  test("recusa nome de uma palavra, CPF e data inválidos", () => {
    expect(validarDependente({ ...ok, nome: "Theo", cpf: "123", nascimento: "31/02/2016" }, hoje)).toEqual({
      nome: "Informe nome e sobrenome.",
      cpf: "Informe um CPF válido.",
      nascimento: "Informe a data no formato dd/mm/aaaa.",
    });
  });
});

describe("formatarDataIso e rotuloGenero", () => {
  test("converte 1996-03-14 em 14/03/1996", () => {
    expect(formatarDataIso("1996-03-14")).toBe("14/03/1996");
  });
  test("rótulos em pt-BR", () => {
    expect(rotuloGenero.NAO_INFORMADO).toBe("Prefiro não dizer");
    expect(rotuloGenero.FEMININO).toBe("Feminino");
  });
});

import { formatarTelefone } from "./conta";

describe("formatarTelefone", () => {
  test("celular e fixo com DDD", () => {
    expect(formatarTelefone("22998765432")).toBe("(22) 99876-5432");
    expect(formatarTelefone("2233334444")).toBe("(22) 3333-4444");
  });
  test("o que não reconhece volta igual", () => {
    expect(formatarTelefone("123")).toBe("123");
  });
});
