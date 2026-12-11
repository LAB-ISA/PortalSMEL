import { describe, expect, it } from "vitest";
import { destinoAposLogin, destinoSemSessao, destinoSessaoExpirada, urlSessaoExpirada } from "./rota-protegida";

describe("destinoSemSessao", () => {
  const sem = { usuario: false, admin: false };

  it("minha conta sem sessão vai para /entrar com volta", () => {
    expect(destinoSemSessao("/minha-conta/dados", "?x=1", sem)).toBe("/entrar?volta=%2Fminha-conta%2Fdados%3Fx%3D1");
  });

  it("inscrição também pede login (o convite e a autorização não)", () => {
    expect(destinoSemSessao("/inscricao/canoa/c1", "", sem)).toBe("/entrar?volta=%2Finscricao%2Fcanoa%2Fc1");
    expect(destinoSemSessao("/inscricao/canoa/c1", "", { ...sem, usuario: true })).toBeNull();
    expect(destinoSemSessao("/matricula/surf/t1", "", sem)).toBe("/entrar?volta=%2Fmatricula%2Fsurf%2Ft1");
    expect(destinoSemSessao("/inscricoes-abertas", "", sem)).toBeNull();
    expect(destinoSemSessao("/convite", "?token=x", sem)).toBeNull();
  });

  it("minha conta com sessão segue", () => {
    expect(destinoSemSessao("/minha-conta", "", { ...sem, usuario: true })).toBeNull();
  });

  it("painel sem sessão de admin vai para /entrar com volta", () => {
    expect(destinoSemSessao("/admin/inscricoes", "", { ...sem, usuario: true })).toBe("/entrar?volta=%2Fadmin%2Finscricoes");
  });

  it("rota legada /admin/login passa livre para redirecionar na página", () => {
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
    expect(urlSessaoExpirada("admin", "/admin/fotos")).toBe("/sessao-expirada?area=admin&volta=%2Fadmin%2Ffotos");
  });

  it("cidadão volta ao /entrar com a página pedida", () => {
    expect(destinoSessaoExpirada("usuario", "/minha-conta/dados")).toBe("/entrar?volta=%2Fminha-conta%2Fdados");
  });

  it("volta suspeita é descartada", () => {
    expect(destinoSessaoExpirada("usuario", "/\t/mal.com")).toBe("/entrar");
    expect(destinoSessaoExpirada("usuario", null)).toBe("/entrar");
  });

  it("painel também volta ao /entrar com a página pedida", () => {
    expect(destinoSessaoExpirada("admin", "/admin/fotos")).toBe("/entrar?volta=%2Fadmin%2Ffotos");
    expect(destinoSessaoExpirada("admin", null)).toBe("/entrar");
  });
});

describe("destinoAposLogin", () => {
  it("admin vai para /admin ou para uma rota /admin solicitada", () => {
    expect(destinoAposLogin("admin", "")).toBe("/admin");
    expect(destinoAposLogin("admin", "/admin/fotos")).toBe("/admin/fotos");
    expect(destinoAposLogin("admin", "/minha-conta")).toBe("/admin");
    expect(destinoAposLogin("admin", "/admin/login")).toBe("/admin");
    expect(destinoAposLogin("admin", "https://malicioso.com")).toBe("/admin");
  });

  it("cidadão vai para /minha-conta ou para uma rota não-admin solicitada", () => {
    expect(destinoAposLogin("usuario", "")).toBe("/minha-conta");
    expect(destinoAposLogin("usuario", "/minha-conta/documentos")).toBe("/minha-conta/documentos");
    expect(destinoAposLogin("usuario", "/admin/fotos")).toBe("/minha-conta");
    expect(destinoAposLogin("usuario", "//malicioso.com")).toBe("/minha-conta");
  });
});
