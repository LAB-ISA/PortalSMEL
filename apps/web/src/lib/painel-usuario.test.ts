import { describe, expect, test } from "vitest";
import { usuarioDaBarra } from "./painel-usuario";

describe("usuarioDaBarra", () => {
  test("iniciais do primeiro e do último nome, papel por perfil", () => {
    expect(usuarioDaBarra({ id: "1", nome: "Carla de Souza Menezes", email: "c@x.org", role: "ADMIN" })).toEqual({
      nome: "Carla de Souza Menezes",
      iniciais: "CM",
      papel: "Coordenação geral",
      email: "c@x.org",
      podeTrocarSenha: false,
    });
    expect(usuarioDaBarra({ id: "2", nome: "joão", email: "j@x.org", role: "GESTOR_MODALIDADE" })).toMatchObject({
      iniciais: "J",
      papel: "Gestão de modalidade",
      podeTrocarSenha: true,
    });
  });
});
