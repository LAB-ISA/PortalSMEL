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
