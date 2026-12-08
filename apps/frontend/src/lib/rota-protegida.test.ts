import { describe, expect, it } from "vitest";
import { destinoSemSessao, destinoSessaoExpirada, urlSessaoExpirada } from "./rota-protegida";

describe("destinoSemSessao", () => {
  const sem = { usuario: false, admin: false };

  it("minha conta sem sessão vai para /entrar com volta", () => {
    expect(destinoSemSessao("/minha-conta/dados", "?x=1", sem)).toBe("/entrar?volta=%2Fminha-conta%2Fdados%3Fx%3D1");
  });

  it("inscrição também pede login (o convite e a autorização não)", () => {
    expect(destinoSemSessao("/inscricao/canoa/c1", "", sem)).toBe("/entrar?volta=%2Finscricao%2Fcanoa%2Fc1");
    expect(destinoSemSessao("/inscricao/canoa/c1", "", { ...sem, usuario: true })).toBeNull();
    expect(destinoSemSessao("/inscricoes-abertas", "", sem)).toBeNull();
    expect(destinoSemSessao("/convite", "?token=x", sem)).toBeNull();
  });

  it("minha conta com sessão segue", () => {
    expect(destinoSemSessao("/minha-conta", "", { ...sem, usuario: true })).toBeNull();
  });

  it("painel sem sessão de admin vai para /admin/login", () => {
    expect(destinoSemSessao("/admin/inscricoes", "", { ...sem, usuario: true })).toBe("/admin/login");
  });

  it("login do painel nunca é barrado", () => {
    expect(destinoSemSessao("/admin/login", "", sem)).toBeNull();
  });

  it("páginas públicas seguem", () => {
    expect(destinoSemSessao("/eventos", "", sem)).toBeNull();
    expect(destinoSemSessao("/administracao", "", sem)).toBeNull();
  });
});


describe("sessão expirada", () => {
  it("leva a área e a página atual para a rota que limpa o cookie", () => {
    expect(urlSessaoExpirada("usuario", "/minha-conta/dados")).toBe("/sessao-expirada?area=usuario&volta=%2Fminha-conta%2Fdados");
    expect(urlSessaoExpirada("admin", null)).toBe("/sessao-expirada?area=admin");
  });

  it("cidadão volta ao login com a página pedida", () => {
    expect(destinoSessaoExpirada("usuario", "/minha-conta/dados")).toBe("/entrar?volta=%2Fminha-conta%2Fdados");
  });

  it("volta suspeita é descartada", () => {
    expect(destinoSessaoExpirada("usuario", "/\t/mal.com")).toBe("/entrar");
    expect(destinoSessaoExpirada("usuario", null)).toBe("/entrar");
  });

  it("painel volta ao login do painel", () => {
    expect(destinoSessaoExpirada("admin", "/admin/fotos")).toBe("/admin/login");
  });
});
