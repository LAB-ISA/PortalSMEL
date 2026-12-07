import { describe, expect, it } from "vitest";
import { destinoSemSessao } from "./rota-protegida";

describe("destinoSemSessao", () => {
  const sem = { usuario: false, admin: false };

  it("minha conta sem sessão vai para /entrar com volta", () => {
    expect(destinoSemSessao("/minha-conta/dados", "?x=1", sem)).toBe("/entrar?volta=%2Fminha-conta%2Fdados%3Fx%3D1");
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
