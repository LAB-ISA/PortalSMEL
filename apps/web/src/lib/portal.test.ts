import { describe, expect, test } from "vitest";
import {
  agruparPorEvento,
  separarPodio,
  textoCompartilharResultado,
  textoPrazoInscricoes,
  linkWhatsapp,
  noticiasDoEvento,
  deslocarMes,
  lerMes,
  mesInicial,
  semanasDoMes,
  diaDaSemana,
  agenda,
  buscarEvento,
  buscarModalidadeDoEvento,
  chaveModalidade,
  eventoEmDestaque,
  eventosDoCarrossel,
  formatarData,
  formatarDataCurta,
  hrefModalidade,
  inscricoesAbertas,
  lerFiltroAgenda,
  nomesMeses,
  noticiasRecentes,
  ordenarEventos,
  normalizarBusca,
  buscarNoticias,
  locaisDosProjetos,
  filtrarProjetos,
  totaisModalidade,
  unidadeVaga,
  vagasRestantes,
  textoIdade,
  rotuloFormato,
  horaInicio,
  tituloMes,
  filtrarModalidades,
  temAuloes,
} from "./portal";
import type { Categoria, Evento, Modalidade, Noticia, Projeto, Turma } from "./tipos";

function categoria(vagas: number, inscritos: number): Categoria {
  return { id: `c-${vagas}-${inscritos}`, slug: `c-${vagas}-${inscritos}`, nome: "Open", descricao: "", faixaEtaria: "18+", idadeMinima: 18, idadeMaxima: null, atletasMin: 1, atletasMax: 1, genero: "livre", vagas, inscritos, listaEspera: 0, abreEm: null, fechaEm: null, inscricoesAbertas: true };
}

function modalidade(parcial: Partial<Modalidade> & Pick<Modalidade, "slug" | "nome" | "eventoSlug" | "dataISO">): Modalidade {
  return {
    id: parcial.slug,
    formato: "individual",
    tipo: "competicao",
    imagem: null,
    imagemDescricao: null,
    atletasMin: 1,
    atletasMax: 1,
    descricao: "",
    local: "Praia da Vila",
    data: "",
    horario: "",
    idadeMinima: 0,
    cor: "turquesa",
    icone: "ondas",
    pictograma: null,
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
    inscricoesAte: null,
    abreEm: null,
    fechaEm: null,
    dataFim: parcial.dataInicio,
    destaque: false,
    publicado: true,
    imagem: null,
    identidade: null,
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
    idadeMinima: 7,
    idadeMaxima: 12,
    vagas: 20,
    inscritos: 5,
    listaEspera: 0,
    matriculasAbertas: true,
    ...parcial,
  };
}

function projeto(slug: string, turmas: Turma[]): Projeto {
  return { id: slug, slug, nome: slug, resumo: "", descricao: "", publico: "", responsavel: "", contatoWhatsapp: "", icone: "ondas", ativo: true, imagem: null, turmas };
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

  test("textoIdade: faixa livre vira 'Idade livre', as outras ganham 'anos'", () => {
    expect(textoIdade("livre")).toBe("Idade livre");
    expect(textoIdade("18+")).toBe("18+ anos");
    expect(textoIdade("7 a 12")).toBe("7 a 12 anos");
    expect(textoIdade("até 17")).toBe("até 17 anos");
  });

  test("rotuloFormato junta os formatos das categorias quando eles se misturam", () => {
    const individual = { ...categoria(16, 0), atletasMin: 1, atletasMax: 1 };
    const dupla = { ...categoria(16, 0), atletasMin: 2, atletasMax: 2 };
    const equipe = { ...categoria(8, 0), atletasMin: 4, atletasMax: 6 };
    expect(rotuloFormato({ ...surf, formato: "dupla", categorias: [individual, dupla] })).toBe("Individual e dupla");
    expect(rotuloFormato({ ...surf, formato: "equipe", categorias: [equipe, individual, dupla] })).toBe("Individual, dupla e equipe");
    expect(rotuloFormato({ ...surf, formato: "dupla", categorias: [dupla, dupla] })).toBe("Dupla");
    expect(rotuloFormato({ ...surf, formato: "equipe", categorias: [] })).toBe("Equipe");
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

  test("eventosDoCarrossel: abertos primeiro (destaque na frente); com menos de dois abertos, completa com os em breve pela data", () => {
    const outroAberto = evento({ slug: "outro", situacao: "aberto", dataInicio: "2026-12-20" });
    expect(eventosDoCarrossel([corrida, regata, copaRecente, festival]).map((e) => e.slug)).toEqual(["festival", "regata", "corrida"]);
    expect(eventosDoCarrossel([outroAberto, corrida, festival]).map((e) => e.slug)).toEqual(["festival", "outro"]);
  });

  test("eventosDoCarrossel ignora encerrados e não publicados, respeita o máximo e pode ficar vazio", () => {
    const rascunho = { ...regata, publicado: false };
    expect(eventosDoCarrossel([festival, rascunho, corrida]).map((e) => e.slug)).toEqual(["festival", "corrida"]);
    expect(eventosDoCarrossel([festival, corrida, regata], 2).map((e) => e.slug)).toEqual(["festival", "regata"]);
    expect(eventosDoCarrossel([copaAntiga, copaRecente])).toEqual([]);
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
      eventoSlug: "festival",
      modalidadeSlug: "volei",
      local: "Praia da Vila",
      href: "/eventos/festival/volei",
      chave: "volei-de-praia",
      horario: "",
      cor: "#2f6fb3",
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
  const noticia = (slug: string, dataISO: string): Noticia => ({ id: slug, slug, titulo: slug, dataISO, resumo: "", paragrafos: [], publicada: true, imagem: null, eventoSlug: null });

  test("noticiasRecentes ordena da mais nova e corta na quantidade", () => {
    const lista = [noticia("a", "2026-11-02"), noticia("b", "2026-12-01"), noticia("c", "2026-11-20")];
    expect(noticiasRecentes(lista, 2).map((n) => n.slug)).toEqual(["b", "c"]);
  });
});

describe("calendário", () => {
  test("tituloMes: mês com inicial maiúscula e 'de' minúsculo", () => {
    expect(tituloMes({ ano: 2027, mes: 1 })).toBe("Janeiro de 2027");
    expect(tituloMes({ ano: 2027, mes: 3 })).toBe("Março de 2027");
  });

  test("horaInicio pega a primeira hora do texto cadastrado, ou nada", () => {
    expect(horaInicio("Início às 08:00h")).toBe("08:00");
    expect(horaInicio("08:00h (Escolinha e Feminino) / 10:00h (Open)")).toBe("08:00");
    expect(horaInicio("08:00h e 10:00h")).toBe("08:00");
    expect(horaInicio("7h30")).toBe("07:30");
    expect(horaInicio("9h")).toBe("09:00");
    expect(horaInicio("")).toBe("");
    expect(horaInicio("A definir")).toBe("");
  });

  test("diaDaSemana calcula sem Date (0 = domingo)", () => {
    expect(diaDaSemana("2027-01-09")).toBe(6); // sábado
    expect(diaDaSemana("2027-01-31")).toBe(0); // domingo
    expect(diaDaSemana("2026-10-03")).toBe(6); // sábado
    expect(diaDaSemana("2024-02-29")).toBe(4); // quinta, ano bissexto
  });

});

describe("grade do calendário", () => {
  test("agenda usa a cor da identidade do evento, ou o azul da Prefeitura", () => {
    const comCor = { ...festival, identidade: { corPrincipal: "#ec1270", corTexto: "#fff", logo: null } };
    expect(agenda([comCor], {})[0].cor).toBe("#ec1270");
    expect(agenda([corrida], {})[0].cor).toBe("#2f6fb3");
  });

  test("lerMes aceita AAAA-MM e recusa o resto", () => {
    expect(lerMes("2027-01")).toEqual({ ano: 2027, mes: 1 });
    expect(lerMes(["2026-12", "2027-01"])).toEqual({ ano: 2026, mes: 12 });
    expect(lerMes("2027-13")).toBeUndefined();
    expect(lerMes("1")).toBeUndefined();
    expect(lerMes(undefined)).toBeUndefined();
  });

  test("deslocarMes vira o ano nas duas direções", () => {
    expect(deslocarMes({ ano: 2026, mes: 12 }, 1)).toEqual({ ano: 2027, mes: 1 });
    expect(deslocarMes({ ano: 2027, mes: 1 }, -1)).toEqual({ ano: 2026, mes: 12 });
    expect(deslocarMes({ ano: 2027, mes: 5 }, 0)).toEqual({ ano: 2027, mes: 5 });
  });

  test("semanasDoMes completa com dias dos meses vizinhos, de domingo a sábado", () => {
    const janeiro = semanasDoMes(2027, 1);
    expect(janeiro).toHaveLength(6);
    expect(janeiro[0][0]).toEqual({ iso: "2026-12-27", dia: 27, doMes: false });
    expect(janeiro[0][5]).toEqual({ iso: "2027-01-01", dia: 1, doMes: true });
    expect(janeiro[5][0]).toEqual({ iso: "2027-01-31", dia: 31, doMes: true });
    expect(janeiro[5][6]).toEqual({ iso: "2027-02-06", dia: 6, doMes: false });
    expect(semanasDoMes(2026, 2)).toHaveLength(4); // começa no domingo, 28 dias
    expect(semanasDoMes(2024, 2).flat().filter((d) => d.doMes)).toHaveLength(29);
  });

  test("mesInicial abre no mês da próxima prova; sem próximas, no mês de hoje", () => {
    const itens = agenda([corrida, festival], {});
    expect(mesInicial(itens, "2026-12-03")).toEqual({ ano: 2027, mes: 1 });
    expect(mesInicial(itens, "2027-02-10")).toEqual({ ano: 2027, mes: 3 });
    expect(mesInicial(itens, "2027-06-01")).toEqual({ ano: 2027, mes: 6 });
  });
});

describe("inscrições por evento", () => {
  test("agruparPorEvento junta por evento, na ordem dos eventos (abertos primeiro) e ignora evento desconhecido", () => {
    const inscricoes = [
      { id: "a", evento: "corrida" },
      { id: "b", evento: "festival" },
      { id: "c", evento: "festival" },
      { id: "d", evento: "nao-existe" },
    ];
    const grupos = agruparPorEvento(inscricoes, (i) => i.evento, [corrida, festival]);
    expect(grupos.map((g) => g.evento.slug)).toEqual(["festival", "corrida"]);
    expect(grupos[0].itens.map((i) => i.id)).toEqual(["b", "c"]);
    expect(grupos[1].itens.map((i) => i.id)).toEqual(["a"]);
  });
});

describe("busca e filtros", () => {
  const noticia = (slug: string, titulo: string, resumo: string) =>
    ({ id: slug, slug, titulo, resumo, dataISO: "2026-12-01", paragrafos: [], publicada: true, imagem: null, eventoSlug: null }) as Noticia;
  const lista = [
    noticia("a", "Inscrições do Futevôlei abertas", "Vagas para duplas"),
    noticia("b", "Escolinha de natação", "Matrículas na Lagoa"),
  ];

  test("normalizarBusca ignora acento, maiúscula e espaços nas pontas", () => {
    expect(normalizarBusca("  Futevôlei ÁGUA ")).toBe("futevolei agua");
  });

  test("buscarNoticias procura no título e no resumo, sem acento", () => {
    expect(buscarNoticias(lista, "futevolei").map((n) => n.slug)).toEqual(["a"]);
    expect(buscarNoticias(lista, "LAGOA").map((n) => n.slug)).toEqual(["b"]);
  });

  test("buscarNoticias com termo vazio devolve tudo", () => {
    expect(buscarNoticias(lista, "  ")).toHaveLength(2);
  });

  const turma = (local: string, matriculasAbertas: boolean) => ({ local, matriculasAbertas }) as Turma;
  const projeto = (slug: string, nome: string, publico: string, turmas: Turma[]) =>
    ({ slug, nome, publico, resumo: "", turmas }) as unknown as Projeto;
  const projetosTeste = [
    projeto("surf", "Surf na Escola", "Crianças de 8 a 14 anos", [turma("Praia de Itaúna", true)]),
    projeto("ativa", "Saquarema Ativa", "Pessoas a partir de 60 anos", [turma("Lagoa", false), turma("Praia de Itaúna", false)]),
  ];

  test("locaisDosProjetos lista os locais das turmas, sem repetir e em ordem", () => {
    expect(locaisDosProjetos(projetosTeste)).toEqual(["Lagoa", "Praia de Itaúna"]);
  });

  test("filtrarProjetos por texto no nome ou público", () => {
    expect(filtrarProjetos(projetosTeste, { termo: "60 anos" }).map((p) => p.slug)).toEqual(["ativa"]);
    expect(filtrarProjetos(projetosTeste, { termo: "surf" }).map((p) => p.slug)).toEqual(["surf"]);
  });

  test("filtrarProjetos por local e por matrícula aberta", () => {
    expect(filtrarProjetos(projetosTeste, { local: "Lagoa" }).map((p) => p.slug)).toEqual(["ativa"]);
    expect(filtrarProjetos(projetosTeste, { soAbertas: true }).map((p) => p.slug)).toEqual(["surf"]);
    expect(filtrarProjetos(projetosTeste, {})).toHaveLength(2);
  });
});

describe("separarPodio", () => {
  test("separa os três primeiros dos demais, pela posição", () => {
    const { podio, demais } = separarPodio([
      { posicao: 4, nome: "D" },
      { posicao: 2, nome: "B" },
      { posicao: 1, nome: "A" },
      { posicao: 3, nome: "C" },
      { posicao: 5, nome: "E" },
    ]);
    expect(podio.map((c) => c.nome)).toEqual(["A", "B", "C"]);
    expect(demais.map((c) => c.nome)).toEqual(["D", "E"]);
  });

  test("com menos de três colocados, o pódio fica só com quem tem", () => {
    const { podio, demais } = separarPodio([{ posicao: 1, nome: "A" }]);
    expect(podio).toHaveLength(1);
    expect(demais).toEqual([]);
  });
});

describe("compartilhar resultado", () => {
  const evento = { nome: "Copa de Futsal", edicao: "2026" } as Evento;
  const resultados = [
    { eventoSlug: "c", modalidadeSlug: "futsal", categoriaId: "futsal-adulto", categoria: "Adulto", publicado: true, grupos: null, mataMata: null, classificacao: [{ posicao: 2, nome: "B" }, { posicao: 1, nome: "A" }] },
    { eventoSlug: "c", modalidadeSlug: "futsal", categoriaId: "futsal-sub17", categoria: "Sub-17", publicado: true, grupos: null, mataMata: null, classificacao: [{ posicao: 1, nome: "C" }] },
  ];

  test("texto cita o evento e o campeão de cada categoria", () => {
    expect(textoCompartilharResultado(evento, resultados)).toBe(
      "Resultados da Copa de Futsal 2026: Adulto, campeão A; Sub-17, campeão C.",
    );
  });

  test("link do WhatsApp usa sempre wa.me e codifica texto e endereço", () => {
    expect(linkWhatsapp("Olá & tchau", "https://portal.gov.br/resultados/x")).toBe(
      "https://wa.me/?text=Ol%C3%A1%20%26%20tchau%20https%3A%2F%2Fportal.gov.br%2Fresultados%2Fx",
    );
  });

  test("notícias do evento, mais recentes primeiro", () => {
    const n = (slug: string, dataISO: string, eventoSlug?: string) => ({ slug, dataISO, eventoSlug }) as Noticia;
    expect(noticiasDoEvento([n("a", "2026-01-01", "c"), n("b", "2026-02-01"), n("c", "2026-03-01", "c")], "c").map((x) => x.slug)).toEqual(["c", "a"]);
  });
});

describe("vagas da modalidade", () => {
  test("vagasRestantes nunca fica negativo", () => {
    expect(vagasRestantes(categoria(10, 4))).toBe(6);
    expect(vagasRestantes(categoria(10, 12))).toBe(0);
  });

  test("totaisModalidade soma as categorias", () => {
    const m = modalidade({ slug: "surf", nome: "Surf", eventoSlug: "festival", dataISO: "2027-01-10", categorias: [categoria(10, 4), { ...categoria(5, 5), listaEspera: 3 }] });
    expect(totaisModalidade(m)).toEqual({ vagas: 15, inscritos: 9, espera: 3, restantes: 6 });
  });

  test("totaisModalidade de modalidade sem categoria é tudo zero", () => {
    const m = modalidade({ slug: "surf", nome: "Surf", eventoSlug: "festival", dataISO: "2027-01-10", categorias: [] });
    expect(totaisModalidade(m)).toEqual({ vagas: 0, inscritos: 0, espera: 0, restantes: 0 });
  });

  test("unidadeVaga segue o formato e o número", () => {
    const base = { slug: "x", nome: "X", eventoSlug: "e", dataISO: "2027-01-10" };
    expect(unidadeVaga(modalidade({ ...base, formato: "individual" }), 1)).toBe("vaga");
    expect(unidadeVaga(modalidade({ ...base, formato: "dupla" }), 2)).toBe("duplas");
    expect(unidadeVaga(modalidade({ ...base, formato: "equipe" }), 1)).toBe("equipe");
  });
});

describe("filtrarModalidades (lista do Festival)", () => {
  const base = { eventoSlug: "festival", dataISO: "2027-01-10" };
  const surf = modalidade({ ...base, slug: "surf", nome: "Surf", local: "Garota de Itaúna" });
  const volei = modalidade({ ...base, slug: "volei", nome: "Vôlei de Praia", formato: "dupla", local: "Barrinha" });
  const lotada = modalidade({ ...base, slug: "lotada", nome: "Lotada", categorias: [categoria(2, 2)] });
  const crossfit = modalidade({ ...base, slug: "crossfit", nome: "Crossfit Mitra", tipo: "aulao", local: "Barrinha", categorias: [] });
  const todas = [surf, volei, lotada, crossfit];
  const slugs = (l: Modalidade[]) => l.map((m) => m.slug);

  test("Todas: competições e aulões", () => {
    expect(slugs(filtrarModalidades(todas, { filtro: "todas", busca: "", soComVagas: false }))).toEqual(["surf", "volei", "lotada", "crossfit"]);
  });

  test("Aulões: só os aulões", () => {
    expect(slugs(filtrarModalidades(todas, { filtro: "aulao", busca: "", soComVagas: false }))).toEqual(["crossfit"]);
  });

  test("Individual, Dupla e Equipe: só competições, mesmo que o aulão conte como individual", () => {
    expect(slugs(filtrarModalidades(todas, { filtro: "individual", busca: "", soComVagas: false }))).toEqual(["surf", "lotada"]);
    expect(slugs(filtrarModalidades(todas, { filtro: "dupla", busca: "", soComVagas: false }))).toEqual(["volei"]);
    expect(slugs(filtrarModalidades(todas, { filtro: "equipe", busca: "", soComVagas: false }))).toEqual([]);
  });

  test("busca por nome ou local e só com vagas continuam valendo junto com o filtro", () => {
    expect(slugs(filtrarModalidades(todas, { filtro: "todas", busca: "barrinha", soComVagas: false }))).toEqual(["volei", "crossfit"]);
    expect(slugs(filtrarModalidades(todas, { filtro: "aulao", busca: "mitra", soComVagas: false }))).toEqual(["crossfit"]);
    expect(slugs(filtrarModalidades(todas, { filtro: "todas", busca: "", soComVagas: true }))).toEqual(["surf", "volei"]);
  });

  test("temAuloes: o botão Aulões só aparece quando existe algum", () => {
    expect(temAuloes(todas)).toBe(true);
    expect(temAuloes([surf, volei])).toBe(false);
  });
});

describe("textoPrazoInscricoes", () => {
  test("com prazo, mostra a data por extenso", () => {
    expect(textoPrazoInscricoes("2026-12-20")).toBe("Inscrições abertas até 20 de dezembro de 2026");
  });

  test("sem prazo, não deixa o 'até' solto", () => {
    expect(textoPrazoInscricoes(null)).toBe("Inscrições abertas");
    expect(textoPrazoInscricoes(undefined)).toBe("Inscrições abertas");
    expect(textoPrazoInscricoes("")).toBe("Inscrições abertas");
  });

  test("data inválida cai na frase sem data", () => {
    expect(textoPrazoInscricoes("2026-02-31")).toBe("Inscrições abertas");
    expect(textoPrazoInscricoes("20/12/2026")).toBe("Inscrições abertas");
    expect(textoPrazoInscricoes("Invalid Date")).toBe("Inscrições abertas");
  });

  test("23:59 de São Paulo continua no mesmo dia (a API entrega o dia de Saquarema, sem conta de fuso aqui)", () => {
    // A API converte 2026-12-21T02:59Z (23:59 de 20/12 em SP) para "2026-12-20" (teste em eventos.mapper.spec.ts).
    expect(textoPrazoInscricoes("2026-12-20")).toContain("20 de dezembro");
  });
});
