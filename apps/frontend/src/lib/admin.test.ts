import { describe, expect, test } from "vitest";
import { areaAtual, baseEvento, doEvento, itemAtivo, provasDoEvento, resumoEvento, resumoProjeto, rotuloSecao, secoesEvento } from "./admin";
import { documentosAnalise, eventos, festival, inscricoesAdmin, listaEspera, projetos } from "./dados";

describe("área administrativa por evento", () => {
  test("lê o evento ou projeto aberto pelo endereço", () => {
    expect(areaAtual("/admin")).toBeUndefined();
    expect(areaAtual("/admin/fotos")).toBeUndefined();
    expect(areaAtual("/admin/eventos/festival-de-verao-2027")).toEqual({ tipo: "evento", slug: "festival-de-verao-2027" });
    expect(areaAtual("/admin/eventos/festival-de-verao-2027/categorias/surf")).toEqual({ tipo: "evento", slug: "festival-de-verao-2027" });
    expect(areaAtual("/admin/projetos/escolinha-de-surf")).toEqual({ tipo: "projeto", slug: "escolinha-de-surf" });
  });

  test("visão geral só fica ativa no endereço exato; as seções também nas subpáginas", () => {
    const base = baseEvento("festival-de-verao-2027");
    expect(itemAtivo(base, base, true)).toBe(true);
    expect(itemAtivo(`${base}/modalidades`, base, true)).toBe(false);
    expect(itemAtivo(`${base}/modalidades/surf`, `${base}/modalidades`)).toBe(true);
    expect(itemAtivo(`${base}/modalidades-extra`, `${base}/modalidades`)).toBe(false);
  });

  test("seções têm caminhos únicos e nome", () => {
    const caminhos = secoesEvento.flatMap((g) => g.itens.map((i) => i.caminho));
    expect(new Set(caminhos).size).toBe(caminhos.length);
    expect(rotuloSecao("/categorias")).toBe("Categorias e vagas");
    expect(rotuloSecao("/nada")).toBeUndefined();
  });

  test("inscrições, documentos e fila do Festival ficam no Festival; os outros eventos não herdam", () => {
    expect(doEvento(inscricoesAdmin, festival)).toHaveLength(inscricoesAdmin.length);
    expect(doEvento(documentosAnalise, festival)).toHaveLength(documentosAnalise.length);
    expect(doEvento(listaEspera, festival)).toHaveLength(listaEspera.length);
    for (const e of eventos.filter((x) => x.slug !== festival.slug)) {
      expect(doEvento(inscricoesAdmin, e)).toHaveLength(0);
      expect(doEvento(listaEspera, e)).toHaveLength(0);
    }
  });

  test("nome da prova junta modalidade e categoria", () => {
    const provas = provasDoEvento(festival);
    const m = festival.modalidades[0];
    expect(provas[m.categorias[0].id]).toBe(`${m.nome} · ${m.categorias[0].nome}`);
  });

  test("resumo do evento e do projeto não passa de 100% e soma a fila", () => {
    for (const e of eventos) {
      const r = resumoEvento(e);
      expect(r.ocupacao).toBeGreaterThanOrEqual(0);
      expect(r.ocupacao).toBeLessThanOrEqual(100);
      expect(r.categorias).toBe(e.modalidades.reduce((s, m) => s + m.categorias.length, 0));
    }
    for (const p of projetos) {
      const r = resumoProjeto(p);
      expect(r.ocupacao).toBeLessThanOrEqual(100);
      expect(r.espera).toBe(p.turmas.reduce((s, t) => s + t.listaEspera, 0));
    }
    expect(resumoEvento({ modalidades: [] }).ocupacao).toBe(0);
  });
});
