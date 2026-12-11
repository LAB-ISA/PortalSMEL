import { describe, expect, it } from "vitest";
import { gruposDeCategorias, validarPessoaBalcao } from "./balcao";

describe("validarPessoaBalcao", () => {
  const hoje = new Date("2027-01-10T12:00:00Z");
  it("aceita adulto com nome e sobrenome, CPF válido e sem e-mail", () => {
    expect(validarPessoaBalcao({ nomeCompleto: "João da Silva", cpf: "529.982.247-25", dataNascimento: "1980-01-02", email: "" }, hoje)).toEqual({});
  });

  it("aponta cada campo com problema", () => {
    expect(validarPessoaBalcao({ nomeCompleto: "João", cpf: "111.111.111-11", dataNascimento: "2015-01-02", email: "sem-arroba" }, hoje)).toEqual({
      nomeCompleto: expect.any(String),
      cpf: expect.any(String),
      dataNascimento: expect.stringContaining("18"),
      email: expect.any(String),
    });
    expect(validarPessoaBalcao({ nomeCompleto: "Ana Lima", cpf: "52998224725", dataNascimento: "", email: "" }, hoje).dataNascimento).toBeDefined();
  });
});

describe("gruposDeCategorias", () => {
  it("agrupa por modalidade (só as permitidas), em ordem alfabética", () => {
    const modalidades = [
      { id: "m2", nome: "Surf", categorias: [{ id: "c3", nome: "Open", atletasMax: 1 }, { id: "c4", nome: "Dupla", atletasMax: 2 }] },
      { id: "m1", nome: "Altinha", categorias: [{ id: "c1", nome: "Quarteto", atletasMax: 4 }] },
      { id: "m3", nome: "Futmesa", categorias: [{ id: "c5", nome: "Individual", atletasMax: 1 }] },
    ];
    expect(gruposDeCategorias(modalidades, new Set(["m1", "m2"]))).toEqual([
      { modalidade: "Altinha", categorias: [{ id: "c1", rotulo: "Quarteto (equipe: os outros entram pelo link)" }] },
      {
        modalidade: "Surf",
        categorias: [
          { id: "c3", rotulo: "Open" },
          { id: "c4", rotulo: "Dupla (dupla: o parceiro entra pelo link)" },
        ],
      },
    ]);
  });
});
