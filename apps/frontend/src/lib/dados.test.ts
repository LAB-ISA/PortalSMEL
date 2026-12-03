import { describe, expect, test } from "vitest";
import { buscarNoticia, buscarProjeto, eventos, festival, noticias, projetos, resultados, resultadosDoEvento } from "./dados";

const iso = /^\d{4}-\d{2}-\d{2}$/;

function unicos(lista: string[]) {
  return new Set(lista).size === lista.length;
}

describe("dados de exemplo do portal", () => {
  test("slugs de eventos, projetos e notícias são únicos", () => {
    expect(unicos(eventos.map((e) => e.slug))).toBe(true);
    expect(unicos(projetos.map((p) => p.slug))).toBe(true);
    expect(unicos(noticias.map((n) => n.slug))).toBe(true);
  });

  test("toda modalidade aponta para o evento que a contém", () => {
    for (const e of eventos) for (const m of e.modalidades) expect(m.eventoSlug).toBe(e.slug);
  });

  test("todas as datas são ISO válidas", () => {
    for (const e of eventos) {
      expect(e.dataInicio).toMatch(iso);
      expect(e.dataFim).toMatch(iso);
      for (const m of e.modalidades) expect(m.dataISO).toMatch(iso);
    }
    for (const n of noticias) expect(n.dataISO).toMatch(iso);
  });

  test("o Festival existe com o slug festival-de-verao-2027 e está em destaque", () => {
    expect(festival.slug).toBe("festival-de-verao-2027");
    expect(festival.destaque).toBe(true);
    expect(eventos).toContain(festival);
  });

  test("há pelo menos um evento em breve, um encerrado com resultados e três projetos", () => {
    expect(eventos.some((e) => e.situacao === "em_breve")).toBe(true);
    const encerrados = eventos.filter((e) => e.situacao === "encerrado");
    expect(encerrados.some((e) => resultadosDoEvento(e.slug).length > 0)).toBe(true);
    expect(projetos.length).toBeGreaterThanOrEqual(3);
  });

  test("resultados apontam para eventos e modalidades que existem", () => {
    for (const r of resultados) {
      const e = eventos.find((x) => x.slug === r.eventoSlug);
      expect(e).toBeDefined();
      expect(e?.modalidades.some((m) => m.slug === r.modalidadeSlug)).toBe(true);
    }
  });

  test("buscas por slug acham e devolvem undefined quando não existe", () => {
    expect(buscarProjeto(projetos[0].slug)).toBe(projetos[0]);
    expect(buscarProjeto("nao-existe")).toBeUndefined();
    expect(buscarNoticia(noticias[0].slug)).toBe(noticias[0]);
    expect(buscarNoticia("nao-existe")).toBeUndefined();
  });
});
