import { describe, expect, it } from "vitest";
import {
  categoriaAbertaAgora,
  eventoNoMomento,
  modalidadeNoMomento,
  proximaAbertura,
  situacaoDaModalidadeAgora,
  textoAbertura,
  avisoDeInscricoes,
} from "./abertura";
import type { Categoria, Evento, Modalidade } from "./tipos";

const AGORA = new Date("2026-12-20T11:59:00.000Z");
const ABRE = "2026-12-20T12:00:00.000Z";

function cat(p: Partial<Categoria> = {}): Categoria {
  return {
    id: "c1", slug: "c1", nome: "Open", descricao: "", faixaEtaria: "livre", idadeMinima: null, idadeMaxima: null,
    atletasMin: 1, atletasMax: 1, genero: "livre", vagas: 10, inscritos: 0, listaEspera: 0,
    abreEm: null, fechaEm: null, inscricoesAbertas: true, ...p,
  };
}

function mod(p: Partial<Modalidade> = {}): Modalidade {
  return {
    id: "m1", slug: "surf", nome: "Surf", formato: "individual", tipo: "competicao", imagem: null, imagemDescricao: null,
    atletasMin: 1, atletasMax: 1, descricao: "", local: "", data: "", horario: "", idadeMinima: 0, cor: "turquesa",
    icone: "ondas", pictograma: null, situacao: "em_breve", documentos: [], categorias: [cat()], responsavel: "",
    eventoSlug: "festival", dataISO: "2027-01-10", ...p,
  } as Modalidade;
}

function ev(p: Partial<Evento> = {}): Evento {
  return {
    id: "e1", slug: "festival", nome: "Festival", edicao: "2027", resumo: "", periodo: "", local: "",
    inscricoesAte: null, abreEm: null, fechaEm: null, dataInicio: "2027-01-10", dataFim: "2027-01-31",
    situacao: "em_breve", destaque: false, publicado: true, imagem: null, identidade: null, modalidades: [mod()], ...p,
  };
}

describe("categoriaAbertaAgora", () => {
  it("fecha antes da abertura e abre no instante exato", () => {
    expect(categoriaAbertaAgora(cat({ abreEm: ABRE }), AGORA)).toBe(false);
    expect(categoriaAbertaAgora(cat({ abreEm: ABRE }), new Date(ABRE))).toBe(true);
  });

  it("fechada à mão fica fechada mesmo dentro da janela", () => {
    expect(categoriaAbertaAgora(cat({ inscricoesAbertas: false }), AGORA)).toBe(false);
  });
});

describe("situação calculada no pedido", () => {
  it("modalidade em_breve no cache vira aberta quando a categoria já abriu", () => {
    const m = mod({ situacao: "em_breve", categorias: [cat({ abreEm: ABRE })] });
    expect(situacaoDaModalidadeAgora(m, new Date("2026-12-20T12:00:01.000Z"))).toBe("aberta");
    expect(modalidadeNoMomento(m, new Date("2026-12-20T12:00:01.000Z")).situacao).toBe("aberta");
  });

  it("modalidade aberta no cache vira encerrada quando todas as categorias fecharam", () => {
    const m = mod({ situacao: "aberta", categorias: [cat({ fechaEm: "2026-12-20T11:00:00.000Z" })] });
    expect(situacaoDaModalidadeAgora(m, AGORA)).toBe("encerrada");
  });

  it("encerrada no cache (evento acabou) continua encerrada", () => {
    // Fechada à mão e sem data de fim: sem o "encerrada" do cache, ficaria "em breve".
    const m = mod({ situacao: "encerrada", categorias: [cat({ inscricoesAbertas: false })] });
    expect(situacaoDaModalidadeAgora(m, AGORA)).toBe("encerrada");
  });

  it("evento: aberto quando uma modalidade abriu; encerrado continua encerrado", () => {
    const m = mod({ categorias: [cat({ abreEm: ABRE })] });
    expect(eventoNoMomento(ev({ modalidades: [m] }), new Date(ABRE)).situacao).toBe("aberto");
    expect(eventoNoMomento(ev({ modalidades: [m] }), AGORA).situacao).toBe("em_breve");
    expect(eventoNoMomento(ev({ situacao: "encerrado", modalidades: [m] }), new Date(ABRE)).situacao).toBe("encerrado");
  });
});

describe("proximaAbertura", () => {
  it("o menor abreEm futuro, ignorando datas passadas e categorias fechadas à mão", () => {
    const categorias = [
      cat({ abreEm: "2026-12-19T12:00:00.000Z" }),
      cat({ abreEm: "2026-12-21T12:00:00.000Z" }),
      cat({ abreEm: ABRE, inscricoesAbertas: false }),
      cat({ abreEm: "2026-12-22T12:00:00.000Z" }),
    ];
    expect(proximaAbertura(categorias, AGORA)).toBe("2026-12-21T12:00:00.000Z");
    expect(proximaAbertura([cat()], AGORA)).toBeNull();
  });
});

describe("textoAbertura", () => {
  it("data e hora de Brasília, minutos só quando não são zero", () => {
    expect(textoAbertura("2026-12-20T12:00:00.000Z")).toBe("Abre em 20/12 às 9h");
    expect(textoAbertura("2026-12-20T12:30:00.000Z")).toBe("Abre em 20/12 às 9h30");
    expect(textoAbertura("2027-01-01T02:05:00.000Z")).toBe("Abre em 31/12 às 23h05");
  });
});

describe("avisoDeInscricoes (capa do Festival)", () => {
  it("antes da hora marcada: diz quando abre, não que está aberto", () => {
    const e = eventoNoMomento(ev({ abreEm: ABRE, modalidades: [mod({ categorias: [cat({ abreEm: ABRE })] })] }), AGORA);
    expect(avisoDeInscricoes(e, AGORA)).toEqual({ tipo: "abre", texto: "Abre em 20/12 às 9h" });
  });

  it("aberto, em breve sem data e encerrado", () => {
    const m = mod({ categorias: [cat({ abreEm: ABRE })] });
    expect(avisoDeInscricoes(eventoNoMomento(ev({ modalidades: [m] }), new Date(ABRE)), new Date(ABRE))).toEqual({ tipo: "aberto" });
    expect(avisoDeInscricoes(ev({ situacao: "em_breve", modalidades: [mod({ categorias: [cat({ inscricoesAbertas: false })] })] }), AGORA)).toEqual({ tipo: "em_breve" });
    expect(avisoDeInscricoes(ev({ situacao: "encerrado" }), AGORA)).toEqual({ tipo: "encerrado" });
  });
});
