// Dados fictícios do protótipo. Nada aqui vem de um banco ou de uma API.
// Quando o back-end existir, estas funções serão trocadas por chamadas à API.

import type {
  Categoria,
  DocumentoAnalise,
  DocumentoParticipante,
  Evento,
  InscricaoAdmin,
  InscricaoParticipante,
  Jogo,
  Modalidade,
  Noticia,
  PessoaEspera,
  Projeto,
  Resultado,
  StatusInscricao,
} from "./tipos";

/**
 * Foto de exemplo (picsum.photos, banco livre): a mesma semente dá sempre a mesma foto.
 * Fictícia: trocar pelas fotos reais da Secretaria antes de publicar.
 */
function fotoFicticia(semente: string, largura = 1600, altura = 1000) {
  return `https://picsum.photos/seed/saquarema-${semente}/${largura}/${altura}`;
}

const FESTIVAL_SLUG = "festival-de-verao-2027";

const docsPadrao = ["Documento de identidade (RG ou CNH)", "Atestado médico", "Termo de responsabilidade assinado"];

const modalidadesFestival: Modalidade[] = [
  {
    id: "m1",
    slug: "surf",
    nome: "Surf",
    formato: "individual",
    atletasMin: 1,
    atletasMax: 1,
    descricao:
      "Baterias de 20 minutos na Praia de Itaúna, com julgamento pelas regras da federação estadual. Prancha própria.",
    local: "Praia de Itaúna",
    data: "30 de janeiro",
    horario: "7h às 13h",
    idadeMinima: 12,
    cor: "turquesa",
    icone: "ondas",
    pictograma: "surf",
    situacao: "aberta",
    documentos: docsPadrao,
    responsavel: "Carla Menezes",
    eventoSlug: FESTIVAL_SLUG,
    dataISO: "2027-01-30",
    categorias: [
      { id: "surf-open-m", slug: "surf-open-m", nome: "Open Masculino", descricao: "A partir de 18 anos", faixaEtaria: "18+", idadeMinima: 18, idadeMaxima: null, atletasMin: 1, atletasMax: 1, genero: "masculino", vagas: 40, inscritos: 34, listaEspera: 0 },
      { id: "surf-open-f", slug: "surf-open-f", nome: "Open Feminino", descricao: "A partir de 18 anos", faixaEtaria: "18+", idadeMinima: 18, idadeMaxima: null, atletasMin: 1, atletasMax: 1, genero: "feminino", vagas: 24, inscritos: 24, listaEspera: 5 },
      { id: "surf-sub16", slug: "surf-sub16", nome: "Sub-16", descricao: "De 12 a 16 anos, com autorização do responsável", faixaEtaria: "12 a 16", idadeMinima: 12, idadeMaxima: 16, atletasMin: 1, atletasMax: 1, genero: "livre", vagas: 20, inscritos: 11, listaEspera: 0 },
      { id: "surf-long", slug: "surf-long", nome: "Longboard", descricao: "Prancha a partir de 9 pés", faixaEtaria: "16+", idadeMinima: 16, idadeMaxima: null, atletasMin: 1, atletasMax: 1, genero: "livre", vagas: 16, inscritos: 9, listaEspera: 0 },
    ],
  },
  {
    id: "m2",
    slug: "futevolei",
    nome: "Futevôlei",
    formato: "dupla",
    atletasMin: 2,
    atletasMax: 2,
    descricao: "Torneio em duplas na arena da Praia da Vila, fase de grupos e mata-mata. Jogos de um set de 18 pontos.",
    local: "Arena da Praia da Vila",
    data: "9 de janeiro",
    horario: "8h às 18h",
    idadeMinima: 14,
    cor: "amarelo",
    icone: "bola",
    pictograma: "futevolei",
    situacao: "aberta",
    documentos: docsPadrao,
    responsavel: "Rodrigo Alves",
    eventoSlug: FESTIVAL_SLUG,
    dataISO: "2027-01-09",
    categorias: [
      { id: "fute-m", slug: "fute-m", nome: "Masculino", descricao: "Duplas masculinas", faixaEtaria: "16+", idadeMinima: 16, idadeMaxima: null, atletasMin: 2, atletasMax: 2, genero: "masculino", vagas: 24, inscritos: 20, listaEspera: 0 },
      { id: "fute-f", slug: "fute-f", nome: "Feminino", descricao: "Duplas femininas", faixaEtaria: "16+", idadeMinima: 16, idadeMaxima: null, atletasMin: 2, atletasMax: 2, genero: "feminino", vagas: 16, inscritos: 16, listaEspera: 3 },
      { id: "fute-misto", slug: "fute-misto", nome: "Misto", descricao: "Um homem e uma mulher", faixaEtaria: "16+", idadeMinima: 16, idadeMaxima: null, atletasMin: 2, atletasMax: 2, genero: "misto", vagas: 16, inscritos: 7, listaEspera: 0 },
    ],
  },
  {
    id: "m3",
    slug: "volei-de-praia",
    nome: "Vôlei de praia 4x4",
    formato: "equipe",
    atletasMin: 4,
    atletasMax: 6,
    descricao: "Equipes de 4 jogadores em quadra, com até 2 reservas. Fase classificatória em grupos e finais no último dia.",
    local: "Arena da Praia da Vila",
    data: "16 e 17 de janeiro",
    horario: "8h às 17h",
    idadeMinima: 15,
    cor: "laranja",
    icone: "pessoas",
    pictograma: "volei-de-praia",
    situacao: "aberta",
    documentos: docsPadrao,
    responsavel: "Rodrigo Alves",
    eventoSlug: FESTIVAL_SLUG,
    dataISO: "2027-01-16",
    categorias: [
      { id: "volei-m", slug: "volei-m", nome: "Masculino", descricao: "Equipes masculinas", faixaEtaria: "15+", idadeMinima: 15, idadeMaxima: null, atletasMin: 4, atletasMax: 6, genero: "masculino", vagas: 12, inscritos: 9, listaEspera: 0 },
      { id: "volei-f", slug: "volei-f", nome: "Feminino", descricao: "Equipes femininas", faixaEtaria: "15+", idadeMinima: 15, idadeMaxima: null, atletasMin: 4, atletasMax: 6, genero: "feminino", vagas: 12, inscritos: 5, listaEspera: 0 },
      { id: "volei-misto", slug: "volei-misto", nome: "Misto", descricao: "Ao menos 2 mulheres em quadra", faixaEtaria: "15+", idadeMinima: 15, idadeMaxima: null, atletasMin: 4, atletasMax: 6, genero: "misto", vagas: 8, inscritos: 8, listaEspera: 2 },
    ],
  },
  {
    id: "m4",
    slug: "canoa-oc6",
    nome: "Canoa OC6",
    formato: "equipe",
    atletasMin: 6,
    atletasMax: 7,
    descricao: "Canoa havaiana de seis lugares em mar aberto, percurso de 12 km. Equipes de 6 remadores e 1 reserva.",
    local: "Lagoa e Praia da Vila",
    data: "31 de janeiro",
    horario: "7h às 11h",
    idadeMinima: 14,
    cor: "magenta",
    icone: "remo",
    pictograma: null,
    situacao: "aberta",
    documentos: [...docsPadrao, "Comprovante de habilidade em natação"],
    responsavel: "Fernanda Rocha",
    eventoSlug: FESTIVAL_SLUG,
    dataISO: "2027-01-31",
    categorias: [
      { id: "oc6-m", slug: "oc6-m", nome: "Masculino", descricao: "6 homens", faixaEtaria: "14+", idadeMinima: 14, idadeMaxima: null, atletasMin: 6, atletasMax: 7, genero: "masculino", vagas: 8, inscritos: 6, listaEspera: 0 },
      { id: "oc6-f", slug: "oc6-f", nome: "Feminino", descricao: "6 mulheres", faixaEtaria: "14+", idadeMinima: 14, idadeMaxima: null, atletasMin: 6, atletasMax: 7, genero: "feminino", vagas: 8, inscritos: 3, listaEspera: 0 },
      { id: "oc6-misto", slug: "oc6-misto", nome: "Misto", descricao: "3 homens e 3 mulheres", faixaEtaria: "14+", idadeMinima: 14, idadeMaxima: null, atletasMin: 6, atletasMax: 7, genero: "misto", vagas: 6, inscritos: 2, listaEspera: 0 },
    ],
  },
  {
    id: "m5",
    slug: "beach-tennis",
    nome: "Beach tennis",
    formato: "dupla",
    atletasMin: 2,
    atletasMax: 2,
    descricao: "Chaves por nível técnico, com jogos de um set até 6 games. Raquete e bolas por conta das duplas.",
    local: "Praia de Itaúna",
    data: "22 a 24 de janeiro",
    horario: "8h às 18h",
    idadeMinima: 12,
    cor: "roxo",
    icone: "raquete",
    pictograma: "beach-tennis",
    situacao: "aberta",
    documentos: docsPadrao.slice(0, 2),
    responsavel: "Carla Menezes",
    eventoSlug: FESTIVAL_SLUG,
    dataISO: "2027-01-22",
    categorias: [
      { id: "bt-ini", slug: "bt-ini", nome: "Iniciante", descricao: "Até 1 ano de prática", faixaEtaria: "12+", idadeMinima: 12, idadeMaxima: null, atletasMin: 2, atletasMax: 2, genero: "livre", vagas: 32, inscritos: 30, listaEspera: 0 },
      { id: "bt-int", slug: "bt-int", nome: "Intermediário", descricao: "De 1 a 3 anos de prática", faixaEtaria: "12+", idadeMinima: 12, idadeMaxima: null, atletasMin: 2, atletasMax: 2, genero: "livre", vagas: 32, inscritos: 18, listaEspera: 0 },
      { id: "bt-av", slug: "bt-av", nome: "Avançado", descricao: "Mais de 3 anos ou ranqueados", faixaEtaria: "16+", idadeMinima: 16, idadeMaxima: null, atletasMin: 2, atletasMax: 2, genero: "livre", vagas: 16, inscritos: 16, listaEspera: 4 },
    ],
  },
  {
    id: "m6",
    slug: "stand-up-paddle",
    nome: "Stand up paddle",
    formato: "individual",
    atletasMin: 1,
    atletasMax: 1,
    descricao: "Duas distâncias na Lagoa de Saquarema. Prancha e remo próprios, colete obrigatório.",
    local: "Lagoa de Saquarema",
    data: "23 de janeiro",
    horario: "7h às 10h",
    idadeMinima: 14,
    cor: "ciano",
    icone: "ondas",
    pictograma: null,
    situacao: "aberta",
    documentos: docsPadrao,
    responsavel: "Fernanda Rocha",
    eventoSlug: FESTIVAL_SLUG,
    dataISO: "2027-01-23",
    categorias: [
      { id: "sup-race", slug: "sup-race", nome: "Race 8 km", descricao: "Prova competitiva", faixaEtaria: "16+", idadeMinima: 16, idadeMaxima: null, atletasMin: 1, atletasMax: 1, genero: "livre", vagas: 40, inscritos: 15, listaEspera: 0 },
      { id: "sup-fun", slug: "sup-fun", nome: "Fun 3 km", descricao: "Participativa, sem cronometragem", faixaEtaria: "14+", idadeMinima: 14, idadeMaxima: null, atletasMin: 1, atletasMax: 1, genero: "livre", vagas: 60, inscritos: 44, listaEspera: 0 },
    ],
  },
  {
    id: "m7",
    slug: "beach-soccer",
    nome: "Beach soccer",
    formato: "equipe",
    atletasMin: 5,
    atletasMax: 10,
    descricao: "Futebol de areia com equipes de 5 jogadores em campo e até 5 reservas.",
    local: "Arena da Praia da Vila",
    data: "24 de janeiro",
    horario: "15h às 21h",
    idadeMinima: 16,
    cor: "laranja",
    icone: "bola",
    pictograma: null,
    situacao: "em_breve",
    documentos: docsPadrao,
    responsavel: "Rodrigo Alves",
    eventoSlug: FESTIVAL_SLUG,
    dataISO: "2027-01-24",
    categorias: [
      { id: "bs-m", slug: "bs-m", nome: "Masculino", descricao: "Equipes masculinas", faixaEtaria: "16+", idadeMinima: 16, idadeMaxima: null, atletasMin: 5, atletasMax: 10, genero: "masculino", vagas: 10, inscritos: 0, listaEspera: 0 },
      { id: "bs-f", slug: "bs-f", nome: "Feminino", descricao: "Equipes femininas", faixaEtaria: "16+", idadeMinima: 16, idadeMaxima: null, atletasMin: 5, atletasMax: 10, genero: "feminino", vagas: 8, inscritos: 0, listaEspera: 0 },
    ],
  },
];

export const festival: Evento = {
  id: "e1",
  slug: FESTIVAL_SLUG,
  imagem: fotoFicticia("festival-praia"),
  nome: "Festival de Verão Saquarema",
  edicao: "2027",
  resumo: "Provas de praia e de água em janeiro, com inscrição gratuita em todas as modalidades.",
  periodo: "9 a 31 de janeiro de 2027",
  local: "Praias de Saquarema, RJ",
  inscricoesAte: "2026-12-20",
  dataInicio: "2027-01-09",
  dataFim: "2027-01-31",
  situacao: "aberto",
  destaque: true,
  publicado: true,
  identidade: { corPrincipal: "#ec1270", corTexto: "#ffffff", logo: "/marca/logo-festival.png" },
  modalidades: modalidadesFestival,
};

/** Modalidades do Festival, mantidas com este nome para as telas que ainda são só do Festival. */
export const modalidades = festival.modalidades;

const corrida: Evento = {
  id: "e2",
  slug: "corrida-de-saquarema-2027",
  imagem: fotoFicticia("corrida-rua"),
  nome: "Corrida de Saquarema",
  edicao: "2027",
  resumo: "Corrida de rua pela orla, com percursos de 5 km e 10 km e caminhada.",
  periodo: "14 de março de 2027",
  local: "Orla de Itaúna",
  inscricoesAte: "2027-02-28",
  dataInicio: "2027-03-14",
  dataFim: "2027-03-14",
  situacao: "em_breve",
  destaque: false,
  publicado: true,
  identidade: null,
  modalidades: [
    {
      id: "c1",
      slug: "corrida-10k",
      nome: "Corrida 10 km",
      formato: "individual",
      atletasMin: 1,
      atletasMax: 1,
      descricao: "Percurso de 10 km pela orla, com largada e chegada no Casarão.",
      local: "Orla de Itaúna",
      data: "14 de março",
      horario: "6h30",
      idadeMinima: 16,
      cor: "laranja",
      icone: "pessoas",
      pictograma: null,
      situacao: "em_breve",
      documentos: ["Documento de identidade (RG ou CNH)", "Termo de responsabilidade assinado"],
      responsavel: "Equipe de corridas",
      eventoSlug: "corrida-de-saquarema-2027",
      dataISO: "2027-03-14",
      categorias: [
        { id: "10k-m", slug: "10k-m", nome: "Geral Masculino", descricao: "A partir de 16 anos", faixaEtaria: "16+", idadeMinima: 16, idadeMaxima: null, atletasMin: 1, atletasMax: 1, genero: "masculino", vagas: 300, inscritos: 0, listaEspera: 0 },
        { id: "10k-f", slug: "10k-f", nome: "Geral Feminino", descricao: "A partir de 16 anos", faixaEtaria: "16+", idadeMinima: 16, idadeMaxima: null, atletasMin: 1, atletasMax: 1, genero: "feminino", vagas: 300, inscritos: 0, listaEspera: 0 },
      ],
    },
    {
      id: "c2",
      slug: "corrida-5k",
      nome: "Corrida 5 km",
      formato: "individual",
      atletasMin: 1,
      atletasMax: 1,
      descricao: "Percurso de 5 km, aberto a iniciantes.",
      local: "Orla de Itaúna",
      data: "14 de março",
      horario: "7h",
      idadeMinima: 12,
      cor: "amarelo",
      icone: "pessoas",
      pictograma: null,
      situacao: "em_breve",
      documentos: ["Documento de identidade (RG ou CNH)", "Termo de responsabilidade assinado"],
      responsavel: "Equipe de corridas",
      eventoSlug: "corrida-de-saquarema-2027",
      dataISO: "2027-03-14",
      categorias: [
        { id: "5k-livre", slug: "5k-livre", nome: "Livre", descricao: "A partir de 12 anos", faixaEtaria: "12+", idadeMinima: 12, idadeMaxima: null, atletasMin: 1, atletasMax: 1, genero: "livre", vagas: 400, inscritos: 0, listaEspera: 0 },
      ],
    },
  ],
};

const copaFutsal: Evento = {
  id: "e3",
  slug: "copa-de-futsal-2026",
  imagem: fotoFicticia("futsal-quadra"),
  nome: "Copa Saquarema de Futsal",
  edicao: "2026",
  resumo: "Campeonato municipal de futsal com equipes dos bairros.",
  periodo: "3 a 25 de outubro de 2026",
  local: "Ginásio Poliesportivo de Bacaxá",
  inscricoesAte: "2026-09-20",
  dataInicio: "2026-10-03",
  dataFim: "2026-10-25",
  situacao: "encerrado",
  destaque: false,
  publicado: true,
  identidade: null,
  modalidades: [
    {
      id: "f1",
      slug: "futsal",
      nome: "Futsal",
      formato: "equipe",
      atletasMin: 8,
      atletasMax: 12,
      descricao: "Equipes de 8 a 12 atletas, fase de grupos e mata-mata.",
      local: "Ginásio Poliesportivo de Bacaxá",
      data: "3 a 25 de outubro",
      horario: "19h às 23h",
      idadeMinima: 15,
      cor: "roxo",
      icone: "bola",
      pictograma: null,
      situacao: "encerrada",
      documentos: ["Documento de identidade (RG ou CNH)", "Atestado médico"],
      responsavel: "Coordenação de futsal",
      eventoSlug: "copa-de-futsal-2026",
      dataISO: "2026-10-03",
      categorias: [
        { id: "futsal-adulto", slug: "futsal-adulto", nome: "Adulto Masculino", descricao: "A partir de 18 anos", faixaEtaria: "18+", idadeMinima: 18, idadeMaxima: null, atletasMin: 8, atletasMax: 12, genero: "masculino", vagas: 16, inscritos: 16, listaEspera: 0 },
        { id: "futsal-sub17", slug: "futsal-sub17", nome: "Sub-17", descricao: "De 15 a 17 anos", faixaEtaria: "15 a 17", idadeMinima: 15, idadeMaxima: 17, atletasMin: 8, atletasMax: 12, genero: "livre", vagas: 12, inscritos: 12, listaEspera: 0 },
      ],
    },
  ],
};

export const eventos: Evento[] = [festival, corrida, copaFutsal];

const ginasio = "Ginásio Poliesportivo de Bacaxá";
let numeroJogo = 0;
/** Atalho para os jogos fictícios do futsal (placar `[mandante, visitante]`). */
function jogo(rodada: number, dataISO: string, horario: string, mandante: string, placar: [number, number] | undefined, visitante: string, penaltis?: [number, number]): Jogo {
  numeroJogo += 1;
  return {
    id: `futsal-${numeroJogo}`,
    rodada,
    dataISO,
    horario,
    local: ginasio,
    mandante,
    visitante,
    golsMandante: placar?.[0] ?? null,
    golsVisitante: placar?.[1] ?? null,
    penaltis: penaltis ? { mandante: penaltis[0], visitante: penaltis[1] } : null,
  };
}

export const resultados: Resultado[] = [
  {
    eventoSlug: "copa-de-futsal-2026",
    modalidadeSlug: "futsal",
    categoriaId: "futsal-adulto",
    categoria: "Adulto Masculino",
    publicado: true,
    classificacao: [
      { posicao: 1, nome: "Bacaxá FC" },
      { posicao: 2, nome: "Unidos de Itaúna" },
      { posicao: 3, nome: "Jaconé Futsal" },
      { posicao: 4, nome: "Vilatur EC" },
    ],
    grupos: [
      {
        nome: "Grupo A",
        equipes: ["Bacaxá FC", "Vilatur EC", "Barra Nova FC", "Raia Futsal"],
        classificados: 2,
        jogos: [
          jogo(1, "2026-10-03", "19h", "Bacaxá FC", [4, 1], "Raia Futsal"),
          jogo(1, "2026-10-03", "20h30", "Vilatur EC", [2, 2], "Barra Nova FC"),
          jogo(2, "2026-10-10", "19h", "Bacaxá FC", [3, 2], "Barra Nova FC"),
          jogo(2, "2026-10-10", "20h30", "Raia Futsal", [1, 3], "Vilatur EC"),
          jogo(3, "2026-10-17", "19h", "Vilatur EC", [2, 2], "Bacaxá FC"),
          jogo(3, "2026-10-17", "20h30", "Barra Nova FC", [3, 3], "Raia Futsal"),
        ],
      },
      {
        nome: "Grupo B",
        equipes: ["Unidos de Itaúna", "Jaconé Futsal", "Porto da Roça EC", "Gravatá FS"],
        classificados: 2,
        jogos: [
          jogo(1, "2026-10-04", "19h", "Unidos de Itaúna", [5, 2], "Gravatá FS"),
          jogo(1, "2026-10-04", "20h30", "Jaconé Futsal", [3, 1], "Porto da Roça EC"),
          jogo(2, "2026-10-11", "19h", "Unidos de Itaúna", [2, 2], "Jaconé Futsal"),
          jogo(2, "2026-10-11", "20h30", "Gravatá FS", [0, 4], "Porto da Roça EC"),
          jogo(3, "2026-10-18", "19h", "Unidos de Itaúna", [3, 1], "Porto da Roça EC"),
          jogo(3, "2026-10-18", "20h30", "Jaconé Futsal", [4, 2], "Gravatá FS"),
        ],
      },
    ],
    mataMata: [
      {
        nome: "Semifinal",
        jogos: [
          jogo(4, "2026-10-22", "19h", "Bacaxá FC", [3, 1], "Jaconé Futsal"),
          jogo(4, "2026-10-22", "20h30", "Unidos de Itaúna", [4, 2], "Vilatur EC"),
        ],
      },
      { nome: "Disputa de 3º lugar", jogos: [jogo(5, "2026-10-25", "17h", "Jaconé Futsal", [5, 3], "Vilatur EC")] },
      { nome: "Final", jogos: [jogo(5, "2026-10-25", "19h", "Bacaxá FC", [3, 2], "Unidos de Itaúna")] },
    ],
  },
  {
    eventoSlug: "copa-de-futsal-2026",
    modalidadeSlug: "futsal",
    categoriaId: "futsal-sub17",
    categoria: "Sub-17",
    publicado: true,
    classificacao: [
      { posicao: 1, nome: "Escolinha Saquá" },
      { posicao: 2, nome: "Sampaio Correia Jovem" },
      { posicao: 3, nome: "Porto da Roça" },
      { posicao: 4, nome: "Itaúna Sub-17" },
    ],
    grupos: [
      {
        nome: "Grupo único",
        equipes: ["Escolinha Saquá", "Sampaio Correia Jovem", "Porto da Roça", "Itaúna Sub-17"],
        classificados: 2,
        jogos: [
          jogo(1, "2026-10-05", "18h", "Escolinha Saquá", [3, 0], "Itaúna Sub-17"),
          jogo(1, "2026-10-05", "19h30", "Sampaio Correia Jovem", [2, 2], "Porto da Roça"),
          jogo(2, "2026-10-12", "18h", "Escolinha Saquá", [2, 1], "Porto da Roça"),
          jogo(2, "2026-10-12", "19h30", "Itaúna Sub-17", [1, 2], "Sampaio Correia Jovem"),
          jogo(3, "2026-10-19", "18h", "Escolinha Saquá", [1, 1], "Sampaio Correia Jovem"),
          jogo(3, "2026-10-19", "19h30", "Porto da Roça", [3, 2], "Itaúna Sub-17"),
        ],
      },
    ],
    mataMata: [{ nome: "Final", jogos: [jogo(4, "2026-10-24", "18h", "Escolinha Saquá", [2, 2], "Sampaio Correia Jovem", [4, 3])] }],
  },
];

export const projetos: Projeto[] = [
  {
    id: "p1",
    slug: "escolinha-de-surf",
    imagem: fotoFicticia("escolinha-surf"),
    nome: "Escolinha de Surf",
    resumo: "Aulas de surf para crianças e adolescentes, com prancha e lycra fornecidas.",
    descricao:
      "A escolinha ensina desde a entrada no mar e a segurança na água até as primeiras manobras. As aulas acontecem pela manhã, com professores e guarda-vidas.",
    publico: "Crianças e adolescentes de 7 a 17 anos",
    responsavel: "Prof. André Lima",
    contatoWhatsapp: "5522999990001",
    icone: "ondas",
    ativo: true,
    turmas: [
      { id: "surf-t1", nome: "Iniciantes (7 a 11 anos)", diasSemana: ["terça", "quinta"], horario: "8h às 9h30", local: "Praia de Itaúna", faixaEtaria: "7 a 11 anos", idadeMinima: 7, idadeMaxima: 11, vagas: 20, inscritos: 20, listaEspera: 6, matriculasAbertas: true },
      { id: "surf-t2", nome: "Iniciantes (12 a 17 anos)", diasSemana: ["quarta", "sexta"], horario: "8h às 9h30", local: "Praia de Itaúna", faixaEtaria: "12 a 17 anos", idadeMinima: 12, idadeMaxima: 17, vagas: 20, inscritos: 12, listaEspera: 0, matriculasAbertas: true },
    ],
  },
  {
    id: "p2",
    slug: "volei-de-praia-infantil",
    imagem: fotoFicticia("volei-infantil"),
    nome: "Vôlei de Praia Infantil",
    resumo: "Treinos de fundamentos e jogos para crianças, na areia da Praia da Vila.",
    descricao: "Turmas por idade, com foco em coordenação, trabalho em equipe e fundamentos do vôlei de praia.",
    publico: "Crianças de 8 a 14 anos",
    responsavel: "Profª Juliana Rocha",
    contatoWhatsapp: "5522999990002",
    icone: "bola",
    ativo: true,
    turmas: [
      { id: "volei-t1", nome: "8 a 10 anos", diasSemana: ["segunda", "quarta"], horario: "16h às 17h", local: "Praia da Vila", faixaEtaria: "8 a 10 anos", idadeMinima: 8, idadeMaxima: 10, vagas: 24, inscritos: 15, listaEspera: 0, matriculasAbertas: true },
      { id: "volei-t2", nome: "11 a 14 anos", diasSemana: ["terça", "quinta"], horario: "16h às 17h30", local: "Praia da Vila", faixaEtaria: "11 a 14 anos", idadeMinima: 11, idadeMaxima: 14, vagas: 24, inscritos: 24, listaEspera: 3, matriculasAbertas: false },
    ],
  },
  {
    id: "p3",
    slug: "ginastica-melhor-idade",
    imagem: fotoFicticia("ginastica"),
    nome: "Ginástica na Melhor Idade",
    resumo: "Alongamento, fortalecimento e caminhada orientada para pessoas a partir de 60 anos.",
    descricao: "Atividade física leve e acompanhada por profissionais de educação física, em praças e orlas da cidade.",
    publico: "Pessoas a partir de 60 anos",
    responsavel: "Prof. Roberto Alves",
    contatoWhatsapp: "5522999990003",
    icone: "pessoas",
    ativo: true,
    turmas: [
      { id: "gin-t1", nome: "Orla de Itaúna", diasSemana: ["segunda", "quarta", "sexta"], horario: "7h às 8h", local: "Orla de Itaúna", faixaEtaria: "60+", idadeMinima: 60, idadeMaxima: null, vagas: 40, inscritos: 31, listaEspera: 0, matriculasAbertas: true },
      { id: "gin-t2", nome: "Praça de Bacaxá", diasSemana: ["terça", "quinta"], horario: "7h às 8h", local: "Praça de Bacaxá", faixaEtaria: "60+", idadeMinima: 60, idadeMaxima: null, vagas: 40, inscritos: 18, listaEspera: 0, matriculasAbertas: true },
    ],
  },
];

export const noticias: Noticia[] = [
  {
    id: "n1",
    slug: "inscricoes-festival-de-verao-2027",
    imagem: fotoFicticia("noticia-festival"),
    titulo: "Abertas as inscrições para o Festival de Verão 2027",
    dataISO: "2026-12-01",
    resumo: "Surf, futevôlei, vôlei de praia, beach tennis e outras provas, de 9 a 31 de janeiro. Inscrição gratuita.",
    publicada: true,
    paragrafos: [
      "A Secretaria de Esporte e Lazer abriu as inscrições para o Festival de Verão Saquarema 2027, com provas de 9 a 31 de janeiro nas praias da cidade.",
      "As inscrições são gratuitas e vão até 20 de dezembro. Cada modalidade tem vagas limitadas; quando a categoria lota, a inscrição entra na lista de espera.",
    ],
    eventoSlug: FESTIVAL_SLUG,
  },
  {
    id: "n2",
    slug: "resultado-copa-de-futsal-2026",
    imagem: fotoFicticia("noticia-futsal"),
    titulo: "Bacaxá FC é campeão da Copa Saquarema de Futsal",
    dataISO: "2026-10-26",
    resumo: "A final no Ginásio de Bacaxá reuniu mais de 800 torcedores. Veja a classificação completa.",
    publicada: true,
    paragrafos: [
      "O Bacaxá FC venceu a Unidos de Itaúna na final da Copa Saquarema de Futsal 2026, disputada no Ginásio Poliesportivo de Bacaxá.",
      "Na categoria Sub-17, o título ficou com a Escolinha Saquá. A classificação completa está na página de resultados.",
    ],
    eventoSlug: "copa-de-futsal-2026",
  },
  {
    id: "n3",
    slug: "novas-turmas-escolinha-de-surf",
    imagem: fotoFicticia("noticia-surf"),
    titulo: "Escolinha de Surf abre nova turma para adolescentes",
    dataISO: "2026-11-18",
    resumo: "A nova turma, para jovens de 12 a 17 anos, tem aulas às quartas e sextas na Praia de Itaúna.",
    publicada: true,
    paragrafos: [
      "A Escolinha de Surf ganhou uma turma para adolescentes de 12 a 17 anos, com aulas às quartas e sextas, das 8h às 9h30.",
      "As pranchas e lycras são fornecidas pela Secretaria. As matrículas são feitas pelo portal.",
    ],
    eventoSlug: null,
  },
  {
    id: "n4",
    slug: "corrida-de-saquarema-2027",
    imagem: fotoFicticia("noticia-corrida"),
    titulo: "Corrida de Saquarema volta em março de 2027",
    dataISO: "2026-11-05",
    resumo: "A prova terá percursos de 5 km e 10 km pela orla de Itaúna. Inscrições a partir de fevereiro.",
    publicada: true,
    paragrafos: [
      "A Corrida de Saquarema acontece em 14 de março de 2027, com largada e chegada no Casarão, na orla de Itaúna.",
      "As inscrições abrem em fevereiro, aqui no portal.",
    ],
    eventoSlug: "corrida-de-saquarema-2027",
  },
];

export function buscarProjeto(slug: string) {
  return projetos.find((p) => p.slug === slug);
}

export function buscarNoticia(slug: string) {
  return noticias.find((n) => n.slug === slug);
}

export function resultadosDoEvento(eventoSlug: string) {
  return resultados.filter((r) => r.eventoSlug === eventoSlug);
}

// ---------- consultas ----------

export function buscarModalidade(slug: string) {
  return modalidades.find((m) => m.slug === slug);
}

export function buscarCategoria(slug: string, categoriaId: string) {
  const modalidade = buscarModalidade(slug);
  const categoria = modalidade?.categorias.find((c) => c.id === categoriaId);
  return modalidade && categoria ? { modalidade, categoria } : undefined;
}

export function categoriaPorId(categoriaId: string) {
  for (const m of modalidades) {
    const c = m.categorias.find((x) => x.id === categoriaId);
    if (c) return { modalidade: m, categoria: c };
  }
  return undefined;
}

export function vagasRestantes(c: Categoria) {
  return Math.max(0, c.vagas - c.inscritos);
}

export function totaisModalidade(m: Modalidade) {
  const vagas = m.categorias.reduce((s, c) => s + c.vagas, 0);
  const inscritos = m.categorias.reduce((s, c) => s + c.inscritos, 0);
  const espera = m.categorias.reduce((s, c) => s + c.listaEspera, 0);
  return { vagas, inscritos, espera, restantes: Math.max(0, vagas - inscritos) };
}

export function unidadeVaga(m: Modalidade, n: number) {
  if (m.formato === "dupla") return n === 1 ? "dupla" : "duplas";
  if (m.formato === "equipe") return n === 1 ? "equipe" : "equipes";
  return n === 1 ? "vaga" : "vagas";
}

// ---------- participante logado (fictício) ----------

export const participante = {
  nome: "Marina Costa",
  primeiroNome: "Marina",
  email: "marina.costa@email.com",
  cpf: "123.456.789-00",
  nascimento: "14/03/1996",
  telefone: "(22) 99876-5432",
  cidade: "Saquarema",
};

export const minhasInscricoes: InscricaoParticipante[] = [
  {
    id: "i1",
    protocolo: "FV27-0142",
    modalidadeSlug: "futevolei",
    categoriaId: "fute-misto",
    status: "confirmada",
    criadaEm: "18/11/2026",
    equipe: {
      nome: "Dupla Marina e Rafael",
      membros: [
        { nome: "Marina Costa", email: "marina.costa@email.com", situacao: "confirmado", capitao: true },
        { nome: "Rafael Lima", email: "rafael.lima@email.com", situacao: "confirmado" },
      ],
    },
    linhaDoTempo: [
      { data: "18/11", titulo: "Inscrição enviada", feito: true },
      { data: "18/11", titulo: "Rafael aceitou o convite", feito: true },
      { data: "20/11", titulo: "Documentos aprovados", feito: true },
      { data: "20/11", titulo: "Inscrição confirmada", descricao: "QR code de check-in liberado.", feito: true },
    ],
  },
  {
    id: "i2",
    protocolo: "FV27-0287",
    modalidadeSlug: "canoa-oc6",
    categoriaId: "oc6-f",
    status: "aguardando_equipe",
    criadaEm: "24/11/2026",
    equipe: {
      nome: "Remadoras da Vila",
      membros: [
        { nome: "Marina Costa", email: "marina.costa@email.com", situacao: "confirmado", capitao: true },
        { nome: "Ana Souza", email: "ana.souza@email.com", situacao: "confirmado" },
        { nome: "Beatriz Nunes", email: "bia.nunes@email.com", situacao: "confirmado" },
        { nome: "Júlia Pires", email: "julia.pires@email.com", situacao: "falta_autorizacao" },
        { nome: "camila.r@email.com", email: "camila.r@email.com", situacao: "convite_enviado" },
        { nome: "leticia.m@email.com", email: "leticia.m@email.com", situacao: "convite_enviado" },
      ],
    },
    linhaDoTempo: [
      { data: "24/11", titulo: "Equipe criada e convites enviados", feito: true },
      { data: "25/11", titulo: "3 de 6 atletas confirmadas", feito: true },
      { data: "—", titulo: "Equipe completa", descricao: "Faltam 2 convites e 1 autorização de responsável.", feito: false },
      { data: "—", titulo: "Análise de documentos", feito: false },
      { data: "—", titulo: "Inscrição confirmada", feito: false },
    ],
  },
  {
    id: "i3",
    protocolo: "FV27-0311",
    modalidadeSlug: "stand-up-paddle",
    categoriaId: "sup-race",
    status: "pendente_documentos",
    criadaEm: "26/11/2026",
    linhaDoTempo: [
      { data: "26/11", titulo: "Inscrição enviada", feito: true },
      { data: "27/11", titulo: "Atestado médico recusado", descricao: "Arquivo ilegível. Envie uma nova foto ou PDF.", feito: true },
      { data: "—", titulo: "Análise de documentos", feito: false },
      { data: "—", titulo: "Inscrição confirmada", feito: false },
    ],
  },
  {
    id: "i4",
    protocolo: "FV27-0356",
    modalidadeSlug: "beach-tennis",
    categoriaId: "bt-av",
    status: "lista_espera",
    criadaEm: "28/11/2026",
    posicaoEspera: 3,
    equipe: {
      nome: "Dupla Marina e Paula",
      membros: [
        { nome: "Marina Costa", email: "marina.costa@email.com", situacao: "confirmado", capitao: true },
        { nome: "Paula Reis", email: "paula.reis@email.com", situacao: "confirmado" },
      ],
    },
    linhaDoTempo: [
      { data: "28/11", titulo: "Entrou na lista de espera", descricao: "Categoria lotada. Posição 3 na fila.", feito: true },
      { data: "—", titulo: "Vaga liberada", descricao: "Você terá 48 horas para confirmar.", feito: false },
      { data: "—", titulo: "Inscrição confirmada", feito: false },
    ],
  },
];

export const meusDocumentos: DocumentoParticipante[] = [
  { id: "d1", tipoSlug: "rg", pessoaId: "u1", exigido: true, tipo: "Documento de identidade (RG ou CNH)", arquivo: "rg-marina.pdf", enviadoEm: "18/11/2026", status: "aprovado", inscricoes: ["i1", "i2", "i3", "i4"] },
  { id: "d2", tipoSlug: "atestado-medico", pessoaId: "u1", exigido: true, tipo: "Atestado médico", arquivo: "atestado-foto.jpg", enviadoEm: "26/11/2026", status: "recusado", motivo: "Arquivo ilegível: a assinatura e o CRM do médico não aparecem.", inscricoes: ["i2", "i3"] },
  { id: "d3", tipoSlug: "termo-responsabilidade", pessoaId: "u1", exigido: true, tipo: "Termo de responsabilidade assinado", arquivo: "termo-assinado.pdf", enviadoEm: "29/11/2026", status: "em_analise", inscricoes: ["i2", "i3"] },
  { id: "d4", tipoSlug: "comprovante-natacao", pessoaId: "u1", exigido: true, tipo: "Comprovante de habilidade em natação", status: "pendente", inscricoes: ["i2"] },
];

// ---------- dados da administração ----------

const nomes = [
  "Ana Souza", "Bruno Carvalho", "Camila Ribeiro", "Diego Martins", "Eduarda Lopes", "Felipe Araújo", "Gabriela Teixeira",
  "Henrique Barros", "Isabela Moreira", "João Pedro Silva", "Karina Dias", "Lucas Fernandes", "Mariana Gomes", "Nicolas Rocha",
  "Olívia Castro", "Pedro Lima", "Rafaela Duarte", "Samuel Pinto", "Tainá Monteiro", "Vinícius Cardoso", "Yasmin Freitas",
  "Arthur Mendes", "Beatriz Nunes", "Caio Batista", "Daniela Vieira", "Enzo Correia", "Fernanda Azevedo", "Gustavo Ramos",
  "Helena Farias", "Igor Moura", "Júlia Pires", "Kauã Santana", "Larissa Melo", "Matheus Cunha", "Natália Prado",
  "Otávio Brito", "Paula Reis", "Rafael Lima", "Sofia Andrade", "Thiago Nogueira",
];
const cidades = ["Saquarema", "Saquarema", "Saquarema", "Araruama", "Cabo Frio", "Maricá", "Niterói", "Rio de Janeiro", "Saquarema", "Rio das Ostras"];
const equipes = ["Remadoras da Vila", "Itaúna Crew", "Tubarões de Saquarema", "Areia Quente", "Maré Alta", "Vila Beach", "Lagoa Azul", "Onda Norte"];
const statusCiclo: StatusInscricao[] = [
  "confirmada", "confirmada", "em_analise", "confirmada", "pendente_documentos", "confirmada", "aguardando_equipe",
  "confirmada", "em_analise", "aguardando_autorizacao", "confirmada", "lista_espera", "confirmada", "recusada", "confirmada", "cancelada",
];

const todasCategorias = modalidades
  .filter((m) => m.situacao === "aberta")
  .flatMap((m) => m.categorias.map((c) => ({ m, c })));

export const inscricoesAdmin: InscricaoAdmin[] = nomes.map((atleta, i) => {
  const { m, c } = todasCategorias[(i * 7) % todasCategorias.length];
  const status = statusCiclo[i % statusCiclo.length];
  const idade = 14 + ((i * 11) % 38);
  const dia = 30 - (i % 28);
  const total = m.documentos.length;
  const ok = status === "confirmada" ? total : status === "pendente_documentos" ? Math.max(0, total - 2) : Math.max(0, total - 1);
  return {
    id: `a${i + 1}`,
    protocolo: `FV27-${String(400 - i * 7).padStart(4, "0")}`,
    atleta,
    idade: status === "aguardando_autorizacao" ? 16 : idade,
    cidade: cidades[i % cidades.length],
    modalidadeSlug: m.slug,
    categoriaId: c.id,
    equipe: m.formato === "individual" ? undefined : m.formato === "dupla" ? `Dupla ${atleta.split(" ")[0]}` : equipes[i % equipes.length],
    status,
    documentos: { ok, total },
    criadaEm: `${String(dia).padStart(2, "0")}/11/2026`,
  };
});

export const documentosAnalise: DocumentoAnalise[] = [
  { id: "da1", atleta: "Marina Costa", idade: 30, tipo: "Termo de responsabilidade assinado", modalidadeSlug: "stand-up-paddle", categoriaId: "sup-race", enviadoEm: "29/11 às 18:42", arquivo: "termo-assinado.pdf", status: "em_analise" },
  { id: "da2", atleta: "Pedro Lima", idade: 16, tipo: "Autorização do responsável", modalidadeSlug: "surf", categoriaId: "surf-sub16", enviadoEm: "29/11 às 16:10", arquivo: "autorizacao-responsavel.pdf", status: "em_analise" },
  { id: "da3", atleta: "Camila Ribeiro", idade: 24, tipo: "Atestado médico", modalidadeSlug: "canoa-oc6", categoriaId: "oc6-f", enviadoEm: "29/11 às 11:05", arquivo: "atestado.jpg", status: "em_analise" },
  { id: "da4", atleta: "Gustavo Ramos", idade: 33, tipo: "Documento de identidade (RG ou CNH)", modalidadeSlug: "volei-de-praia", categoriaId: "volei-m", enviadoEm: "28/11 às 21:37", arquivo: "cnh-frente-verso.pdf", status: "em_analise" },
  { id: "da5", atleta: "Larissa Melo", idade: 19, tipo: "Comprovante de habilidade em natação", modalidadeSlug: "canoa-oc6", categoriaId: "oc6-misto", enviadoEm: "28/11 às 14:20", arquivo: "certificado-natacao.pdf", status: "em_analise" },
  { id: "da6", atleta: "Thiago Nogueira", idade: 41, tipo: "Atestado médico", modalidadeSlug: "stand-up-paddle", categoriaId: "sup-race", enviadoEm: "28/11 às 09:02", arquivo: "atestado-thiago.pdf", status: "em_analise" },
  { id: "da7", atleta: "Sofia Andrade", idade: 15, tipo: "Autorização do responsável", modalidadeSlug: "beach-tennis", categoriaId: "bt-ini", enviadoEm: "27/11 às 19:55", arquivo: "autorizacao.jpg", status: "em_analise" },
  { id: "da8", atleta: "Bruno Carvalho", idade: 27, tipo: "Atestado médico", modalidadeSlug: "surf", categoriaId: "surf-open-m", enviadoEm: "27/11 às 08:30", arquivo: "atestado-bruno.pdf", status: "aprovado" },
  { id: "da9", atleta: "Karina Dias", idade: 22, tipo: "Documento de identidade (RG ou CNH)", modalidadeSlug: "futevolei", categoriaId: "fute-f", enviadoEm: "26/11 às 17:12", arquivo: "rg.jpg", status: "recusado", motivo: "Foto cortada, falta o verso." },
];

export const listaEspera: PessoaEspera[] = [
  { id: "e1", posicao: 1, atleta: "Yasmin Freitas", modalidadeSlug: "surf", categoriaId: "surf-open-f", entrouEm: "21/11 às 10:14", contato: "(22) 99811-2233" },
  { id: "e2", posicao: 2, atleta: "Helena Farias", modalidadeSlug: "surf", categoriaId: "surf-open-f", entrouEm: "22/11 às 08:47", contato: "(21) 98777-1020" },
  { id: "e3", posicao: 3, atleta: "Tainá Monteiro", modalidadeSlug: "surf", categoriaId: "surf-open-f", entrouEm: "24/11 às 19:30", contato: "(22) 99640-5512" },
  { id: "e4", posicao: 4, atleta: "Daniela Vieira", modalidadeSlug: "surf", categoriaId: "surf-open-f", entrouEm: "26/11 às 13:02", contato: "(22) 99120-8890" },
  { id: "e5", posicao: 5, atleta: "Natália Prado", modalidadeSlug: "surf", categoriaId: "surf-open-f", entrouEm: "29/11 às 07:55", contato: "(21) 99456-3321" },
  { id: "e6", posicao: 1, atleta: "Rafaela Duarte", equipe: "Dupla Rafaela", modalidadeSlug: "futevolei", categoriaId: "fute-f", entrouEm: "23/11 às 15:20", contato: "(22) 99301-4455" },
  { id: "e7", posicao: 2, atleta: "Olívia Castro", equipe: "Dupla Olívia", modalidadeSlug: "futevolei", categoriaId: "fute-f", entrouEm: "25/11 às 09:41", contato: "(22) 98888-1212" },
  { id: "e8", posicao: 3, atleta: "Eduarda Lopes", equipe: "Dupla Eduarda", modalidadeSlug: "futevolei", categoriaId: "fute-f", entrouEm: "28/11 às 20:05", contato: "(21) 99777-6543" },
  { id: "e9", posicao: 1, atleta: "Caio Batista", equipe: "Maré Alta", modalidadeSlug: "volei-de-praia", categoriaId: "volei-misto", entrouEm: "26/11 às 11:11", contato: "(22) 99234-1111" },
  { id: "e10", posicao: 2, atleta: "Igor Moura", equipe: "Onda Norte", modalidadeSlug: "volei-de-praia", categoriaId: "volei-misto", entrouEm: "29/11 às 16:40", contato: "(22) 99555-2020" },
  { id: "e11", posicao: 1, atleta: "Matheus Cunha", equipe: "Dupla Matheus", modalidadeSlug: "beach-tennis", categoriaId: "bt-av", entrouEm: "25/11 às 10:00", contato: "(22) 99876-0001" },
  { id: "e12", posicao: 2, atleta: "Larissa Melo", equipe: "Dupla Larissa", modalidadeSlug: "beach-tennis", categoriaId: "bt-av", entrouEm: "27/11 às 12:30", contato: "(22) 99876-0002" },
  { id: "e13", posicao: 3, atleta: "Marina Costa", equipe: "Dupla Marina e Paula", modalidadeSlug: "beach-tennis", categoriaId: "bt-av", entrouEm: "28/11 às 09:15", contato: "(22) 99876-5432" },
  { id: "e14", posicao: 4, atleta: "Enzo Correia", equipe: "Dupla Enzo", modalidadeSlug: "beach-tennis", categoriaId: "bt-av", entrouEm: "30/11 às 18:22", contato: "(22) 99876-0004" },
];

// Inscrições por dia desde a abertura (17/11 a 30/11). Os totais batem: 277 vagas ocupadas + 14 na lista de espera = 291.
export const inscricoesPorDia = [
  { dia: "17/11", total: 31 }, { dia: "18/11", total: 42 }, { dia: "19/11", total: 25 }, { dia: "20/11", total: 19 },
  { dia: "21/11", total: 14 }, { dia: "22/11", total: 12 }, { dia: "23/11", total: 23 }, { dia: "24/11", total: 34 },
  { dia: "25/11", total: 22 }, { dia: "26/11", total: 18 }, { dia: "27/11", total: 15 }, { dia: "28/11", total: 13 },
  { dia: "29/11", total: 10 }, { dia: "30/11", total: 13 },
];

export const resumoStatus: { status: StatusInscricao; total: number }[] = [
  { status: "confirmada", total: 193 },
  { status: "em_analise", total: 41 },
  { status: "pendente_documentos", total: 23 },
  { status: "aguardando_equipe", total: 14 },
  { status: "aguardando_autorizacao", total: 6 },
  { status: "lista_espera", total: 14 },
];

export const faixasEtarias = [
  { faixa: "12 a 17", total: 34 },
  { faixa: "18 a 24", total: 63 },
  { faixa: "25 a 34", total: 92 },
  { faixa: "35 a 44", total: 67 },
  { faixa: "45 a 59", total: 29 },
  { faixa: "60+", total: 6 },
];

export const cidadesTop = [
  { cidade: "Saquarema", total: 142 },
  { cidade: "Araruama", total: 38 },
  { cidade: "Rio de Janeiro", total: 31 },
  { cidade: "Niterói", total: 22 },
  { cidade: "Cabo Frio", total: 19 },
  { cidade: "Maricá", total: 14 },
  { cidade: "Outras", total: 0 },
].map((c, _i, arr) => (c.cidade === "Outras" ? { ...c, total: 291 - arr.slice(0, 6).reduce((s, x) => s + x.total, 0) } : c));

export const generoPorModalidade = modalidades
  .filter((m) => m.situacao === "aberta")
  .map((m, i) => {
    const total = totaisModalidade(m).inscritos;
    const fem = Math.round(total * [0.4, 0.45, 0.38, 0.52, 0.5, 0.47][i]);
    return { modalidade: m.nome, feminino: fem, masculino: total - fem };
  });

export function inscricaoPorId(id: string) {
  return minhasInscricoes.find((i) => i.id === id);
}

export function documentosDaInscricao(id: string) {
  return meusDocumentos.filter((d) => d.inscricoes.includes(id));
}

/** Nome curto "Modalidade · Categoria" a partir dos ids. */
export function nomeProva(modalidadeSlug: string, categoriaId: string) {
  const achado = buscarCategoria(modalidadeSlug, categoriaId);
  return achado ? `${achado.modalidade.nome} · ${achado.categoria.nome}` : categoriaId;
}

// ---------- pessoa da organização logada (fictícia) ----------

export const administrador = {
  nome: "Carla Menezes",
  iniciais: "CM",
  papel: "Coordenação geral",
  email: "carla.menezes@organizacao.exemplo",
};
