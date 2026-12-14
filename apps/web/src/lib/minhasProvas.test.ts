import { describe, expect, test } from "vitest";
import { inscricaoDaProva, minhasPorProva, soAsMinhas } from "@/lib/minhasProvas";

const ins = (id: string, status: string, modalidadeSlug = "surf", eventoSlug = "festival") => ({ id, status: status as never, eventoSlug, modalidadeSlug });

describe("minhas provas no calendário", () => {
  test("só inscrições ativas contam; recusada e cancelada ficam de fora", () => {
    const mapa = minhasPorProva([ins("a", "recusada"), ins("b", "cancelada", "sup"), ins("c", "em_analise", "volei")]);
    expect(inscricaoDaProva(mapa, { eventoSlug: "festival", modalidadeSlug: "surf" })).toBeUndefined();
    expect(inscricaoDaProva(mapa, { eventoSlug: "festival", modalidadeSlug: "sup" })).toBeUndefined();
    expect(inscricaoDaProva(mapa, { eventoSlug: "festival", modalidadeSlug: "volei" })).toEqual({
      id: "c",
      status: "em_analise",
      situacao: "em análise",
      href: "/minha-conta/inscricoes/c",
    });
  });

  test("com duas inscrições na mesma prova (a sua e a de um dependente), mostra a mais firme", () => {
    const mapa = minhasPorProva([ins("fila", "lista_espera"), ins("ok", "confirmada")]);
    expect(inscricaoDaProva(mapa, { eventoSlug: "festival", modalidadeSlug: "surf" })?.id).toBe("ok");
  });

  test("a mesma modalidade em outro evento não se confunde", () => {
    const mapa = minhasPorProva([ins("a", "confirmada", "surf", "festival")]);
    expect(inscricaoDaProva(mapa, { eventoSlug: "circuito", modalidadeSlug: "surf" })).toBeUndefined();
  });

  test("Só as minhas deixa só as provas com inscrição", () => {
    const mapa = minhasPorProva([ins("a", "confirmada", "surf")]);
    const itens = [
      { eventoSlug: "festival", modalidadeSlug: "surf" },
      { eventoSlug: "festival", modalidadeSlug: "sup" },
    ];
    expect(soAsMinhas(itens, mapa)).toEqual([{ eventoSlug: "festival", modalidadeSlug: "surf" }]);
  });
});
