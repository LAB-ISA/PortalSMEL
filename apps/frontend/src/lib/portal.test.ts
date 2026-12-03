import { describe, expect, test } from "vitest";
import {
  agruparAgendaPorMes,
  diaDaSemana,
  gradeDoMes,
  provasPorMes,
  agenda,
  buscarEvento,
  buscarModalidadeDoEvento,
  chaveModalidade,
  eventoEmDestaque,
  formatarData,
  formatarDataCurta,
  hrefModalidade,
  inscricoesAbertas,
  lerFiltroAgenda,
  nomesMeses,
  noticiasRecentes,
  ordenarEventos,
} from "./portal";
import type { Categoria, Evento, Modalidade, Noticia, Projeto, Turma } from "./tipos";

function categoria(vagas: number, inscritos: number): Categoria {
  return { id: `c-${vagas}-${inscritos}`, nome: "Open", descricao: "", faixaEtaria: "18+", genero: "livre", vagas, inscritos, listaEspera: 0 };
}

function modalidade(parcial: Partial<Modalidade> & Pick<Modalidade, "slug" | "nome" | "eventoSlug" | "dataISO">): Modalidade {
  return {
    id: parcial.slug,
    formato: "individual",
    atletasMin: 1,
    atletasMax: 1,
    descricao: "",
    local: "Praia da Vila",
    data: "",
    horario: "",
    idadeMinima: 0,
    cor: "turquesa",
    icone: "ondas",
    situacao: "aberta",
    documentos: [],
    categorias: [categoria(10, 4)],
    responsavel: "",
    ...parcial,
  };
}

function evento(parcial: Partial<Evento> & Pick<Evento, "slug" | "situacao" | "dataInicio">): Evento {
  return {
    id: parcial.slug,
    nome: parcial.slug,
    edicao: "2027",
    resumo: "",
    periodo: "",
    local: "Saquarema",
    inscricoesAte: "",
    dataFim: parcial.dataInicio,
    modalidades: [],
    ...parcial,
  };
}

function turma(parcial: Partial<Turma>): Turma {
  return {
    id: "t1",
    nome: "Turma A",
    diasSemana: ["terça"],
    horario: "08:00",
    local: "Praia da Vila",
    faixaEtaria: "7 a 12",
    vagas: 20,
    inscritos: 5,
    listaEspera: 0,
    matriculasAbertas: true,
    ...parcial,
  };
}

function projeto(slug: string, turmas: Turma[]): Projeto {
  return { id: slug, slug, nome: slug, resumo: "", descricao: "", publico: "", responsavel: "", contatoWhatsapp: "", icone: "ondas", turmas };
}

const surf = modalidade({ slug: "surf", nome: "Surf", eventoSlug: "festival", dataISO: "2027-01-30" });
const volei = modalidade({ slug: "volei", nome: "Vôlei de Praia", eventoSlug: "festival", dataISO: "2027-01-16", categorias: [categoria(8, 8)] });
const sup = modalidade({ slug: "sup", nome: "SUP", eventoSlug: "festival", dataISO: "2027-01-20", situacao: "em_breve", categorias: [categoria(30, 0)] });
const corridaRua = modalidade({ slug: "10k", nome: "Corrida 10 km", eventoSlug: "corrida", dataISO: "2027-03-14" });

const festival = evento({ slug: "festival", situacao: "aberto", dataInicio: "2027-01-09", destaque: true, modalidades: [surf, volei, sup] });
const corrida = evento({ slug: "corrida", situacao: "em_breve", dataInicio: "2027-03-14", modalidades: [corridaRua] });
const copaAntiga = evento({ slug: "copa-2025", situacao: "encerrado", dataInicio: "2025-10-01" });
const copaRecente = evento({ slug: "copa-2026", situacao: "encerrado", dataInicio: "2026-10-01" });
const regata = evento({ slug: "regata", situacao: "em_breve", dataInicio: "2027-02-10" });

describe("datas", () => {
  test("formatarData não sofre com fuso", () => {
    expect(formatarData("2027-01-09")).toBe("9 de janeiro de 2027");
  });

  test("formatarDataCurta", () => {
    expect(formatarDataCurta("2027-01-09")).toBe("9/1");
  });

  test("nomesMeses tem os doze meses em ordem", () => {
    expect(nomesMeses).toHaveLength(12);
    expect(nomesMeses[0]).toBe("janeiro");
    expect(nomesMeses[3]).toBe("abril");
  });
});

describe("modalidades", () => {
  test("chaveModalidade tira acento e espaço", () => {
    expect(chaveModalidade("Vôlei de Praia")).toBe("volei-de-praia");
  });

  test("hrefModalidade aponta para a modalidade dentro do evento", () => {
    expect(hrefModalidade({ ...surf, eventoSlug: "festival-de-verao-2027", slug: "surf" })).toBe("/eventos/festival-de-verao-2027/surf");
  });

  test("buscarEvento e buscarModalidadeDoEvento acham pelo slug e devolvem undefined quando não existe", () => {
    expect(buscarEvento([festival, corrida], "corrida")).toBe(corrida);
    expect(buscarEvento([festival], "nao-existe")).toBeUndefined();
    expect(buscarModalidadeDoEvento(festival, "volei")).toBe(volei);
    expect(buscarModalidadeDoEvento(festival, "nao-existe")).toBeUndefined();
  });
});

describe("eventos", () => {
  test("ordenarEventos: abertos, depois em breve por data crescente, depois encerrados do mais recente", () => {
    const ordem = ordenarEventos([copaAntiga, corrida, festival, copaRecente, regata]).map((e) => e.slug);
    expect(ordem).toEqual(["festival", "regata", "corrida", "copa-2026", "copa-2025"]);
  });

  test("eventoEmDestaque prefere o marcado como destaque e não encerrado", () => {
    expect(eventoEmDestaque([corrida, festival])).toBe(festival);
    expect(eventoEmDestaque([{ ...copaRecente, destaque: true }, festival])).toBe(festival);
  });

  test("eventoEmDestaque sem destaque usa o primeiro aberto; sem abertos, undefined", () => {
    const semDestaque = { ...festival, destaque: false };
    expect(eventoEmDestaque([corrida, semDestaque])).toBe(semDestaque);
    expect(eventoEmDestaque([corrida, copaRecente])).toBeUndefined();
  });
});

describe("inscrições abertas", () => {
  test("ignora evento encerrado e em breve, e projeto sem turma com matrícula aberta", () => {
    const itens = inscricoesAbertas(
      [festival, corrida, copaRecente],
      [projeto("surf-kids", [turma({ matriculasAbertas: true })]), projeto("ginastica", [turma({ matriculasAbertas: false })])],
    );
    expect(itens.map((i) => `${i.tipo}:${i.slug}`)).toEqual(["evento:festival", "projeto:surf-kids"]);
    expect(itens[0].href).toBe("/eventos/festival");
    expect(itens[1].href).toBe("/projetos/surf-kids");
  });

  test("soma vagas restantes só de modalidades com situacao 'aberta' e turmas com matrícula aberta", () => {
    const itens = inscricoesAbertas(
      [festival],
      [projeto("surf-kids", [turma({ vagas: 20, inscritos: 5 }), turma({ id: "t2", vagas: 10, inscritos: 10 }), turma({ id: "t3", vagas: 9, inscritos: 0, matriculasAbertas: false })])],
    );
    // surf 10-4 = 6; vôlei lotado = 0; SUP em breve não conta
    expect(itens[0].vagasRestantes).toBe(6);
    // 15 + 0; turma fechada não conta
    expect(itens[1].vagasRestantes).toBe(15);
  });
});

describe("agenda", () => {
  test("ordena por data e traz evento, local, link e chave", () => {
    const itens = agenda([corrida, festival], {});
    expect(itens.map((i) => i.dataISO)).toEqual(["2027-01-16", "2027-01-20", "2027-01-30", "2027-03-14"]);
    expect(itens[0]).toEqual({
      dataISO: "2027-01-16",
      titulo: "Vôlei de Praia",
      evento: "festival",
      local: "Praia da Vila",
      href: "/eventos/festival/volei",
      chave: "volei-de-praia",
    });
  });

  test("filtra por mês e por chave de modalidade", () => {
    expect(agenda([corrida, festival], { mes: 3 }).map((i) => i.titulo)).toEqual(["Corrida 10 km"]);
    expect(agenda([corrida, festival], { modalidade: "surf" }).map((i) => i.titulo)).toEqual(["Surf"]);
    expect(agenda([corrida, festival], { mes: 4 })).toEqual([]);
  });

  test("lerFiltroAgenda ignora mes fora de 1..12, mes não numérico e modalidade fora das chaves válidas", () => {
    expect(lerFiltroAgenda({ mes: "13" }, [])).toEqual({});
    expect(lerFiltroAgenda({ mes: "0" }, [])).toEqual({});
    expect(lerFiltroAgenda({ mes: "abc" }, [])).toEqual({});
    expect(lerFiltroAgenda({ mes: "1", modalidade: "xyz" }, ["surf"])).toEqual({ mes: 1 });
    expect(lerFiltroAgenda({ mes: ["2", "3"], modalidade: "surf" }, ["surf"])).toEqual({ mes: 2, modalidade: "surf" });
  });
});

describe("notícias", () => {
  const noticia = (slug: string, dataISO: string): Noticia => ({ slug, titulo: slug, dataISO, resumo: "", paragrafos: [] });

  test("noticiasRecentes ordena da mais nova e corta na quantidade", () => {
    const lista = [noticia("a", "2026-11-02"), noticia("b", "2026-12-01"), noticia("c", "2026-11-20")];
    expect(noticiasRecentes(lista, 2).map((n) => n.slug)).toEqual(["b", "c"]);
  });
});

describe("agruparAgendaPorMes", () => {
  const item = (dataISO: string) => ({ dataISO, titulo: "Surf", evento: "Festival", local: "Itaúna", href: `/x/${dataISO}`, chave: "surf" });

  test("agrupa por mês na ordem recebida, com id sem espaços e título legível", () => {
    const grupos = agruparAgendaPorMes([item("2027-01-09"), item("2027-01-30"), item("2027-03-02")]);
    expect(grupos.map((g) => g.id)).toEqual(["mes-2027-01", "mes-2027-03"]);
    expect(grupos.map((g) => g.titulo)).toEqual(["janeiro de 2027", "março de 2027"]);
    expect(grupos[0].itens).toHaveLength(2);
    for (const g of grupos) expect(g.id).not.toMatch(/\s/);
  });
});

describe("calendário", () => {
  test("diaDaSemana calcula sem Date (0 = domingo)", () => {
    expect(diaDaSemana("2027-01-09")).toBe(6); // sábado
    expect(diaDaSemana("2027-01-31")).toBe(0); // domingo
    expect(diaDaSemana("2026-10-03")).toBe(6); // sábado
    expect(diaDaSemana("2024-02-29")).toBe(4); // quinta, ano bissexto
  });

  test("gradeDoMes monta semanas de domingo a sábado com vazios nas pontas", () => {
    const janeiro = gradeDoMes(2027, 1);
    expect(janeiro).toHaveLength(6);
    expect(janeiro[0]).toEqual([null, null, null, null, null, 1, 2]);
    expect(janeiro[5]).toEqual([31, null, null, null, null, null, null]);
    const fevereiro = gradeDoMes(2026, 2); // começa no domingo, 28 dias
    expect(fevereiro).toHaveLength(4);
    expect(fevereiro[3]).toEqual([22, 23, 24, 25, 26, 27, 28]);
    expect(gradeDoMes(2024, 2).flat().filter(Boolean)).toHaveLength(29);
  });

  test("provasPorMes conta as provas de cada mês (1 a 12)", () => {
    const contagem = provasPorMes([corrida, festival]);
    expect(contagem[1]).toBe(3);
    expect(contagem[3]).toBe(1);
    expect(contagem[4]).toBe(0);
    expect(provasPorMes([corrida, festival], "surf")[1]).toBe(1);
  });
});
