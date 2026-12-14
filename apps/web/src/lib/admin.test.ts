import type { Evento, Projeto } from "@festival-de-verao/shared-types";
import { describe, expect, test } from "vitest";
import { areaAtual, baseEvento, doEvento, itemAtivo, provasDoEvento, resumoEvento, resumoProjeto, rotuloSecao, secoesEvento } from "./admin";

const eventoTeste = {
  slug: "festival-de-verao-2027",
  modalidades: [
    {
      nome: "Surf",
      categorias: [
        { id: "cat-1", nome: "Open Masculino", vagas: 32, inscritos: 20 },
        { id: "cat-2", nome: "Sub-18", vagas: 16, inscritos: 16 },
      ],
    },
  ],
} as unknown as Evento;

const outroEvento = {
  slug: "corrida-2027",
  modalidades: [
    {
      nome: "Corrida 5km",
      categorias: [{ id: "cat-3", nome: "Geral", vagas: 100, inscritos: 40 }],
    },
  ],
} as unknown as Evento;

const projetoTeste = {
  turmas: [
    { vagas: 20, inscritos: 18, listaEspera: 2, aberta: true },
    { vagas: 10, inscritos: 10, listaEspera: 3, aberta: false },
  ],
} as unknown as Projeto;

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
    expect(rotuloSecao("/modalidades")).toBe("Modalidades");
    expect(rotuloSecao("/satisfacao")).toBe("Satisfação");
    // Categorias e vagas ficam dentro de cada modalidade, não no menu do evento.
    expect(rotuloSecao("/categorias")).toBeUndefined();
    expect(rotuloSecao("/nada")).toBeUndefined();
  });

  test("doEvento filtra itens apenas pelas categorias do evento", () => {
    const itens = [{ categoriaId: "cat-1" }, { categoriaId: "cat-2" }];
    expect(doEvento(itens, eventoTeste)).toHaveLength(2);
    expect(doEvento(itens, outroEvento)).toHaveLength(0);
  });

  test("nome da prova junta modalidade e categoria", () => {
    const provas = provasDoEvento(eventoTeste);
    expect(provas["cat-1"]).toBe("Surf · Open Masculino");
    expect(provas["cat-2"]).toBe("Surf · Sub-18");
  });

  test("resumo do evento e do projeto não passa de 100% e soma a fila", () => {
    const rEv = resumoEvento(eventoTeste);
    expect(rEv.ocupacao).toBe(75);
    expect(rEv.categorias).toBe(2);

    const rProj = resumoProjeto(projetoTeste);
    expect(rProj.ocupacao).toBeLessThanOrEqual(100);
    expect(rProj.espera).toBe(5);
    expect(resumoEvento({ modalidades: [] }).ocupacao).toBe(0);
  });
});
