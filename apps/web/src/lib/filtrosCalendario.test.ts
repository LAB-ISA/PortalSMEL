import { describe, expect, test } from "vitest";
import { filtrarAgenda, hrefCalendario, lerFiltrosCalendario, temFiltro } from "@/lib/filtrosCalendario";

const validos = { eventos: ["festival-de-verao-2027", "corrida"], modalidades: ["surf", "sup"], logado: true };

describe("filtros do Calendário na URL", () => {
  test("lê evento, modalidade e Só as minhas; ignora o que não existe", () => {
    expect(lerFiltrosCalendario({ evento: "corrida", modalidade: "surf", minhas: "1" }, validos)).toEqual({ evento: "corrida", modalidade: "surf", minhas: true });
    expect(lerFiltrosCalendario({ evento: "inventado", modalidade: "xadrez", minhas: "sim" }, validos)).toEqual({});
    expect(lerFiltrosCalendario({ evento: ["corrida", "outro"] }, validos)).toEqual({ evento: "corrida" });
  });

  test("Só as minhas não vale sem login", () => {
    expect(lerFiltrosCalendario({ minhas: "1" }, { ...validos, logado: false })).toEqual({});
  });

  test("o link mantém o mês e os filtros, e ida e volta dão o mesmo filtro", () => {
    const f = { evento: "festival-de-verao-2027", modalidade: "sup", minhas: true };
    const href = hrefCalendario("2027-01", f);
    expect(href).toBe("/calendario?mes=2027-01&evento=festival-de-verao-2027&modalidade=sup&minhas=1");
    const busca = Object.fromEntries(new URL(href, "http://x").searchParams);
    expect(lerFiltrosCalendario(busca, validos)).toEqual(f);
    expect(hrefCalendario("2027-02")).toBe("/calendario?mes=2027-02");
  });

  test("filtra por evento e modalidade juntos", () => {
    const itens = [
      { eventoSlug: "festival-de-verao-2027", chave: "surf" },
      { eventoSlug: "festival-de-verao-2027", chave: "sup" },
      { eventoSlug: "corrida", chave: "surf" },
    ];
    expect(filtrarAgenda(itens, { evento: "festival-de-verao-2027" })).toHaveLength(2);
    expect(filtrarAgenda(itens, { modalidade: "surf" })).toHaveLength(2);
    expect(filtrarAgenda(itens, { evento: "corrida", modalidade: "surf" })).toEqual([{ eventoSlug: "corrida", chave: "surf" }]);
    expect(temFiltro({})).toBe(false);
    expect(temFiltro({ minhas: true })).toBe(true);
  });
});
