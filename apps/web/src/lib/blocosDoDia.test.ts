import { describe, expect, test } from "vitest";
import { blocosDoDia, blocosVisiveis, rotuloDoDia } from "@/lib/blocosDoDia";
import { SLUG_FESTIVAL, type ItemAgenda } from "@/lib/portal";

const prova = (titulo: string, eventoSlug: string, evento = eventoSlug): ItemAgenda => ({
  dataISO: "2027-02-07",
  titulo,
  evento,
  eventoSlug,
  modalidadeSlug: titulo.toLowerCase(),
  local: "Praia de Itaúna",
  href: `/eventos/${eventoSlug}/${titulo.toLowerCase()}`,
  chave: `${eventoSlug}/${titulo}`,
  horario: "07:00",
  cor: "#2f6fb3",
});
const festival = (t: string) => prova(t, SLUG_FESTIVAL, "Festival de Verão Saquarema");

describe("blocosDoDia", () => {
  test("um evento só vira um bloco com todas as provas", () => {
    const b = blocosDoDia([festival("Surf"), festival("Canoa")]);
    expect(b).toHaveLength(1);
    expect(b[0]).toMatchObject({ evento: "Festival de Verão", festival: true });
    expect(b[0].provas.map((p) => p.titulo)).toEqual(["Surf", "Canoa"]);
  });

  test("dois eventos no mesmo dia: um bloco para cada, na ordem do dia", () => {
    const b = blocosDoDia([festival("Canoa"), festival("Skimboard"), prova("Corrida", "corrida", "Corrida de Verão"), festival("Surf")]);
    expect(b.map((x) => [x.evento, x.provas.length])).toEqual([
      ["Festival de Verão", 3],
      ["Corrida de Verão", 1],
    ]);
  });

  test("evento com uma prova fica com ela (o bloco mostra o nome e a hora)", () => {
    const [b] = blocosDoDia([prova("Corrida", "corrida", "Corrida de Verão")]);
    expect(b).toMatchObject({ evento: "Corrida de Verão", festival: false });
    expect(b.provas).toHaveLength(1);
  });

  test("sem provas, sem blocos", () => {
    expect(blocosDoDia([])).toEqual([]);
  });
});

describe("blocosVisiveis", () => {
  const blocos = (n: number) => blocosDoDia(Array.from({ length: n }, (_, i) => prova(`P${i}`, `ev${i}`)));

  test("até 3 eventos, todos aparecem", () => {
    expect(blocosVisiveis(blocos(3))).toMatchObject({ escondidos: 0 });
    expect(blocosVisiveis(blocos(3)).visiveis).toHaveLength(3);
  });

  test("mais de 3 eventos: 2 blocos e \"+N eventos\" na terceira linha, para a célula não crescer", () => {
    const r = blocosVisiveis(blocos(5));
    expect(r.visiveis.map((b) => b.eventoSlug)).toEqual(["ev0", "ev1"]);
    expect(r.escondidos).toBe(3);
  });
});

describe("rotuloDoDia", () => {
  test("lista cada evento com o número de provas", () => {
    const b = blocosDoDia([...["A", "B", "C", "D", "E"].map(festival), prova("Corrida", "corrida", "Corrida de Verão")]);
    expect(rotuloDoDia("2027-02-07", b)).toBe("7 de fevereiro: Festival de Verão, 5 provas; Corrida de Verão, 1 prova");
  });

  test("dia sem provas", () => {
    expect(rotuloDoDia("2027-02-14", [])).toBe("14 de fevereiro: sem provas");
  });
});
