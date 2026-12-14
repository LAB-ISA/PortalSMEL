// Festival de Verão Saquarema 2027: o conteúdo que a equipe mantém no código. Rodar o seed de novo só atualiza a
// aparência (ver semear.ts); o resto a organização edita pelo painel.
import { CORES_ONDA, IdPictograma, PICTOGRAMAS, TipoModalidade } from '@festival-de-verao/shared-types';
import { ID_FESTIVAL_2027 } from '../../src/common/constants/eventos.constants';
import { DadosEvento, DadosModalidade } from './semear';

const ANO = 2027;

/** Documentos exigidos em todas as modalidades do Festival (os mesmos que a migration conteudo_publico liga). */
const DOCUMENTOS_FESTIVAL = ['identidade', 'atestado-medico', 'termo-responsabilidade'];

interface ModalidadeInicial {
  nome: string;
  slug: string;
  local: string;
  dataResumo: string;
  horarioResumo: string;
  contatoNome: string;
  contatoWhatsapp: string;
  /** Desenho da modalidade quando o slug não é o de um pictograma (null = sem desenho, usa o ícone de pessoas). */
  pictograma?: IdPictograma | null;
  /** Padrão: competição. */
  tipo?: TipoModalidade;
  categorias: Array<{
    nome: string;
    slug: string;
    atletasMin: number;
    atletasMax: number;
    limiteVagas: number;
    idadeMinima?: number;
    idadeMaxima?: number;
  }>;
}

export const MODALIDADES_INICIAIS: ModalidadeInicial[] = [
  {
    nome: 'Altinha',
    slug: 'altinha',
    local: 'Barrinha',
    dataResumo: '10/01',
    horarioResumo: 'Início às 08:00h',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    categorias: [
      {
        nome: 'Quarteto (Masculino, Feminino ou Unissex)',
        slug: 'altinha-quarteto-unissex',
        atletasMin: 4, atletasMax: 4,
        limiteVagas: 16,
      },
    ],
  },
  {
    nome: 'Futmesa',
    slug: 'futmesa',
    local: 'Barrinha',
    dataResumo: '10/01',
    horarioResumo: 'Início às 10:00h',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    categorias: [
      {
        nome: 'Individual Masculino',
        slug: 'futmesa-individual-masculino',
        atletasMin: 1, atletasMax: 1,
        limiteVagas: 16,
      },
      {
        nome: 'Dupla Masculino',
        slug: 'futmesa-dupla-masculino',
        atletasMin: 2, atletasMax: 2,
        limiteVagas: 16,
      },
    ],
  },
  {
    nome: 'Futevôlei',
    slug: 'futevolei',
    local: 'Barrinha',
    dataResumo: '09/01',
    horarioResumo: '08:00h (Escolinha e Feminino) / 10:00h (Open)',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    categorias: [
      {
        nome: 'Dupla Masculino Open',
        slug: 'futevolei-dupla-masculino-open',
        atletasMin: 2, atletasMax: 2,
        limiteVagas: 16,
      },
      {
        nome: 'Dupla Feminina Iniciante',
        slug: 'futevolei-dupla-feminina-iniciante',
        atletasMin: 2, atletasMax: 2,
        limiteVagas: 16,
      },
      {
        nome: 'Dupla Escolinha Masculina',
        slug: 'futevolei-dupla-escolinha-masculina',
        atletasMin: 2, atletasMax: 2,
        limiteVagas: 16,
      },
    ],
  },
  {
    nome: 'Beach Tennis',
    slug: 'beach-tennis',
    local: 'Barrinha',
    dataResumo: '22/01, 23/01 e 24/01',
    horarioResumo: 'Início às 08:00h',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    categorias: [
      { nome: 'Dupla Masculina C', slug: 'bt-dupla-masculina-c', atletasMin: 2, atletasMax: 2, limiteVagas: 16 },
      { nome: 'Dupla Masculina D', slug: 'bt-dupla-masculina-d', atletasMin: 2, atletasMax: 2, limiteVagas: 16 },
      { nome: 'Dupla Masculina E', slug: 'bt-dupla-masculina-e', atletasMin: 2, atletasMax: 2, limiteVagas: 16 },
      { nome: 'Dupla Feminina C', slug: 'bt-dupla-feminina-c', atletasMin: 2, atletasMax: 2, limiteVagas: 16 },
      { nome: 'Dupla Feminina D', slug: 'bt-dupla-feminina-d', atletasMin: 2, atletasMax: 2, limiteVagas: 16 },
      { nome: 'Dupla Feminina E', slug: 'bt-dupla-feminina-e', atletasMin: 2, atletasMax: 2, limiteVagas: 16 },
    ],
  },
  {
    nome: 'Vôlei de Praia',
    slug: 'volei-de-praia',
    local: 'Barrinha',
    dataResumo: '16/01 e 17/01',
    horarioResumo: '08:00h e 10:00h',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    categorias: [
      { nome: 'Dupla Masculina Open', slug: 'volei-dupla-masculina-open', atletasMin: 2, atletasMax: 2, limiteVagas: 12 },
      {
        nome: 'Dupla Masculina Master 40+',
        slug: 'volei-dupla-masculina-master-40',
        atletasMin: 2, atletasMax: 2,
        limiteVagas: 12,
        idadeMinima: 40,
      },
      {
        nome: 'Dupla Masculina Intermediário',
        slug: 'volei-dupla-masculina-intermediario',
        atletasMin: 2, atletasMax: 2,
        limiteVagas: 12,
      },
      {
        nome: 'Dupla Masculina Escolinha (8 a 15 anos)',
        slug: 'volei-dupla-masculina-escolinha',
        atletasMin: 2, atletasMax: 2,
        limiteVagas: 12,
        idadeMinima: 8,
        idadeMaxima: 15,
      },
      { nome: 'Dupla Feminina Open', slug: 'volei-dupla-feminina-open', atletasMin: 2, atletasMax: 2, limiteVagas: 12 },
      {
        nome: 'Dupla Feminina Master 40+',
        slug: 'volei-dupla-feminina-master-40',
        atletasMin: 2, atletasMax: 2,
        limiteVagas: 12,
        idadeMinima: 40,
      },
      {
        nome: 'Dupla Feminina Intermediário',
        slug: 'volei-dupla-feminina-intermediario',
        atletasMin: 2, atletasMax: 2,
        limiteVagas: 12,
      },
      {
        nome: 'Dupla Feminina Escolinha (8 a 15 anos)',
        slug: 'volei-dupla-feminina-escolinha',
        atletasMin: 2, atletasMax: 2,
        limiteVagas: 12,
        idadeMinima: 8,
        idadeMaxima: 15,
      },
    ],
  },
  {
    nome: 'Bodyboard',
    slug: 'bodyboard',
    local: 'Vila',
    dataResumo: '24/01',
    horarioResumo: 'Início às 08:00h',
    contatoNome: 'Adonai',
    contatoWhatsapp: '5521996858509',
    categorias: [
      { nome: 'Masculino Sub 12', slug: 'bodyboard-masculino-sub-12', atletasMin: 1, atletasMax: 1, limiteVagas: 24, idadeMaxima: 12 },
      { nome: 'Masculino Sub 16', slug: 'bodyboard-masculino-sub-16', atletasMin: 1, atletasMax: 1, limiteVagas: 24, idadeMaxima: 16 },
      { nome: 'Masculino Sub 18', slug: 'bodyboard-masculino-sub-18', atletasMin: 1, atletasMax: 1, limiteVagas: 24, idadeMaxima: 18 },
      { nome: 'Feminino Sub 12', slug: 'bodyboard-feminino-sub-12', atletasMin: 1, atletasMax: 1, limiteVagas: 24, idadeMaxima: 12 },
      { nome: 'Feminino Sub 16', slug: 'bodyboard-feminino-sub-16', atletasMin: 1, atletasMax: 1, limiteVagas: 24, idadeMaxima: 16 },
      { nome: 'Feminino Sub 18', slug: 'bodyboard-feminino-sub-18', atletasMin: 1, atletasMax: 1, limiteVagas: 24, idadeMaxima: 18 },
    ],
  },
  {
    nome: 'Surf',
    slug: 'surf',
    local: 'Garota de Itaúna',
    dataResumo: '30/01',
    horarioResumo: 'Início às 07:30h',
    contatoNome: 'Eduarda',
    contatoWhatsapp: '5522999795311',
    categorias: [
      { nome: 'Masculino Sub 12', slug: 'surf-masculino-sub-12', atletasMin: 1, atletasMax: 1, limiteVagas: 24, idadeMaxima: 12 },
      { nome: 'Masculino Sub 18', slug: 'surf-masculino-sub-18', atletasMin: 1, atletasMax: 1, limiteVagas: 24, idadeMaxima: 18 },
      { nome: 'Masculino Open', slug: 'surf-masculino-open', atletasMin: 1, atletasMax: 1, limiteVagas: 32 },
      { nome: 'Masculino Master', slug: 'surf-masculino-master', atletasMin: 1, atletasMax: 1, limiteVagas: 24 },
      { nome: 'Masculino Longboard', slug: 'surf-masculino-longboard', atletasMin: 1, atletasMax: 1, limiteVagas: 24 },
      { nome: 'Feminino Sub 12', slug: 'surf-feminino-sub-12', atletasMin: 1, atletasMax: 1, limiteVagas: 24, idadeMaxima: 12 },
      { nome: 'Feminino Sub 18', slug: 'surf-feminino-sub-18', atletasMin: 1, atletasMax: 1, limiteVagas: 24, idadeMaxima: 18 },
      { nome: 'Feminino Open', slug: 'surf-feminino-open', atletasMin: 1, atletasMax: 1, limiteVagas: 24 },
      { nome: 'Feminino Master', slug: 'surf-feminino-master', atletasMin: 1, atletasMax: 1, limiteVagas: 24 },
      { nome: 'Feminino Longboard', slug: 'surf-feminino-longboard', atletasMin: 1, atletasMax: 1, limiteVagas: 24 },
    ],
  },
  {
    nome: 'Canoa OC6',
    slug: 'canoa-oc6',
    local: 'Orla do Boqueirão',
    dataResumo: '31/01',
    horarioResumo: 'Início às 07:00h',
    contatoNome: 'Ernane',
    contatoWhatsapp: '5521980955488',
    categorias: [
      { nome: 'Masculina Open', slug: 'canoa-oc6-masculina-open', atletasMin: 6, atletasMax: 6, limiteVagas: 7 },
      { nome: 'Feminina Open', slug: 'canoa-oc6-feminina-open', atletasMin: 6, atletasMax: 6, limiteVagas: 7 },
      { nome: 'Mista Open', slug: 'canoa-oc6-mista-open', atletasMin: 6, atletasMax: 6, limiteVagas: 10 },
      { nome: 'Masculina 40+', slug: 'canoa-oc6-masculina-40', atletasMin: 6, atletasMax: 6, limiteVagas: 7, idadeMinima: 40 },
      { nome: 'Feminina 40+', slug: 'canoa-oc6-feminina-40', atletasMin: 6, atletasMax: 6, limiteVagas: 7, idadeMinima: 40 },
      { nome: 'Mista 40+', slug: 'canoa-oc6-mista-40', atletasMin: 6, atletasMax: 6, limiteVagas: 7, idadeMinima: 40 },
      { nome: 'Masculina 50+', slug: 'canoa-oc6-masculina-50', atletasMin: 6, atletasMax: 6, limiteVagas: 7, idadeMinima: 50 },
      { nome: 'Feminina 50+', slug: 'canoa-oc6-feminina-50', atletasMin: 6, atletasMax: 6, limiteVagas: 7, idadeMinima: 50 },
      { nome: 'Mista 50+', slug: 'canoa-oc6-mista-50', atletasMin: 6, atletasMax: 6, limiteVagas: 7, idadeMinima: 50 },
      { nome: 'Masculina 60+', slug: 'canoa-oc6-masculina-60', atletasMin: 6, atletasMax: 6, limiteVagas: 7, idadeMinima: 60 },
      { nome: 'Feminina 60+', slug: 'canoa-oc6-feminina-60', atletasMin: 6, atletasMax: 6, limiteVagas: 7, idadeMinima: 60 },
      { nome: 'Mista 60+', slug: 'canoa-oc6-mista-60', atletasMin: 6, atletasMax: 6, limiteVagas: 10, idadeMinima: 60 },
    ],
  },
  {
    nome: 'SUP',
    slug: 'sup',
    local: 'Orla do Boqueirão',
    dataResumo: '31/01',
    horarioResumo: 'Início às 07:00h',
    contatoNome: 'Mauro',
    contatoWhatsapp: '5522981226492',
    categorias: [
      { nome: 'Masculina Amador', slug: 'sup-masculina-amador', atletasMin: 1, atletasMax: 1, limiteVagas: 30 },
      { nome: 'Masculina Pro', slug: 'sup-masculina-pro', atletasMin: 1, atletasMax: 1, limiteVagas: 30 },
      { nome: 'Masculina Master 40+', slug: 'sup-masculina-master-40', atletasMin: 1, atletasMax: 1, limiteVagas: 30, idadeMinima: 40 },
      { nome: 'Masculina Master 55+', slug: 'sup-masculina-master-55', atletasMin: 1, atletasMax: 1, limiteVagas: 30, idadeMinima: 55 },
      { nome: 'Feminina Amador', slug: 'sup-feminina-amador', atletasMin: 1, atletasMax: 1, limiteVagas: 30 },
      { nome: 'Feminina Pro', slug: 'sup-feminina-pro', atletasMin: 1, atletasMax: 1, limiteVagas: 30 },
      { nome: 'Feminina Master 40+', slug: 'sup-feminina-master-40', atletasMin: 1, atletasMax: 1, limiteVagas: 30, idadeMinima: 40 },
      { nome: 'Feminina Master 55+', slug: 'sup-feminina-master-55', atletasMin: 1, atletasMax: 1, limiteVagas: 30, idadeMinima: 55 },
      { nome: 'SUP Dog Open', slug: 'sup-dog-open', atletasMin: 1, atletasMax: 1, limiteVagas: 20 },
    ],
  },
  {
    nome: 'Bodysurf',
    slug: 'bodysurf',
    local: 'Vila',
    dataResumo: '17/01',
    horarioResumo: 'Início às 08:00h',
    contatoNome: 'Vinícius',
    contatoWhatsapp: '5522999577535',
    categorias: [
      { nome: 'Masculino Bodysurf', slug: 'bodysurf-masculino', atletasMin: 1, atletasMax: 1, limiteVagas: 30 },
      { nome: 'Feminino Bodysurf', slug: 'bodysurf-feminino', atletasMin: 1, atletasMax: 1, limiteVagas: 30 },
      { nome: 'Júnior Bodysurf', slug: 'bodysurf-junior', atletasMin: 1, atletasMax: 1, limiteVagas: 30 },
      { nome: 'Kids Bodysurf', slug: 'bodysurf-kids', atletasMin: 1, atletasMax: 1, limiteVagas: 30 },
      { nome: 'Handsurf Masculino', slug: 'bodysurf-handsurf-masculino', atletasMin: 1, atletasMax: 1, limiteVagas: 30 },
    ],
  },
  // Provas novas da programação de janeiro: as categorias e vagas a organização cria pelo painel.
  {
    nome: 'Natação',
    slug: 'natacao',
    local: 'Vila',
    dataResumo: '10/01 (data reserva: 16/01)',
    horarioResumo: 'Horário a confirmar',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    categorias: [],
  },
  {
    nome: 'Atletas do Futuro',
    slug: 'atletas-do-futuro',
    local: 'Barrinha',
    dataResumo: '30/01',
    horarioResumo: 'Horário a confirmar',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    pictograma: 'surf',
    categorias: [],
  },
  {
    nome: 'BeachBoxing',
    slug: 'beachboxing',
    local: 'Barrinha',
    dataResumo: '31/01',
    horarioResumo: 'Horário a confirmar',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    categorias: [],
  },
  // Aulões das academias parceiras: por enquanto só na programação, sem inscrição (sem categoria = "Em breve").
  {
    nome: 'Crossfit Mitra',
    slug: 'crossfit-mitra',
    local: 'Barrinha',
    dataResumo: '09/01',
    horarioResumo: '07h',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    pictograma: null,
    tipo: 'aulao',
    categorias: [],
  },
  {
    nome: 'Fitdance Mitra',
    slug: 'fitdance-mitra',
    local: 'Barrinha',
    dataResumo: '09/01',
    horarioResumo: '17h',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    pictograma: null,
    tipo: 'aulao',
    categorias: [],
  },
  {
    nome: 'Funcional Monstros',
    slug: 'funcional-monstros',
    local: 'Barrinha',
    dataResumo: '16/01',
    horarioResumo: '07h',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    pictograma: null,
    tipo: 'aulao',
    categorias: [],
  },
  {
    nome: 'Welitinho',
    slug: 'welitinho',
    local: 'Barrinha',
    dataResumo: '16/01',
    horarioResumo: '17h',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    pictograma: null,
    tipo: 'aulao',
    categorias: [],
  },
  {
    nome: 'Mitra',
    slug: 'mitra',
    local: 'Garota de Itaúna',
    dataResumo: '16/01, 23/01 e 30/01',
    horarioResumo: 'Horário a confirmar',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    pictograma: null,
    tipo: 'aulao',
    categorias: [],
  },
  {
    nome: 'Crossfit Saquarema',
    slug: 'crossfit-saquarema',
    local: 'Barrinha',
    dataResumo: '23/01',
    horarioResumo: '07h',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    pictograma: null,
    tipo: 'aulao',
    categorias: [],
  },
  {
    nome: 'Dança Serio Coelho',
    slug: 'danca-serio-coelho',
    local: 'Barrinha',
    dataResumo: '23/01',
    horarioResumo: '17h',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    pictograma: null,
    tipo: 'aulao',
    categorias: [],
  },
  {
    nome: 'Crosstraining Mirante',
    slug: 'crosstraining-mirante',
    local: 'Barrinha',
    dataResumo: '30/01',
    horarioResumo: '07h',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    pictograma: null,
    tipo: 'aulao',
    categorias: [],
  },
  {
    nome: 'Dança Sandro Luiz',
    slug: 'danca-sandro-luiz',
    local: 'Barrinha',
    dataResumo: '30/01',
    horarioResumo: '17h',
    contatoNome: 'Organização Festival de Verão',
    contatoWhatsapp: '5522999844441',
    pictograma: null,
    tipo: 'aulao',
    categorias: [],
  },
];

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

/** Primeiro "dd/mm" do resumo de data, no ano do Festival (AAAA-MM-DD). */
export function dataProvaDoResumo(dataResumo: string, ano = ANO): string | null {
  const achado = /(\d{2})\/(\d{2})/.exec(dataResumo);
  return achado ? `${ano}-${achado[2]}-${achado[1]}` : null;
}

/** "10 de janeiro a 8 de fevereiro de 2027", "9 a 31 de janeiro de 2027" ou "14 de março de 2027". */
export function periodoPorExtenso(inicio: string, fim: string): string {
  const [ai, mi, di] = inicio.split('-').map(Number);
  const [af, mf, df] = fim.split('-').map(Number);
  const ateFim = `${df} de ${MESES[mf - 1]} de ${af}`;
  if (inicio === fim) return ateFim;
  if (ai === af && mi === mf) return `${di} a ${ateFim}`;
  if (ai === af) return `${di} de ${MESES[mi - 1]} a ${ateFim}`;
  return `${di} de ${MESES[mi - 1]} de ${ai} a ${ateFim}`;
}

function pictogramaDe(m: ModalidadeInicial): IdPictograma | null {
  if (m.pictograma !== undefined) return m.pictograma;
  return (PICTOGRAMAS as readonly string[]).includes(m.slug) ? (m.slug as IdPictograma) : null;
}

// Em ordem de data (a mesma da programação); no mesmo dia, a ordem da lista acima.
const emOrdem = [...MODALIDADES_INICIAIS].sort((a, b) =>
  (dataProvaDoResumo(a.dataResumo) ?? '').localeCompare(dataProvaDoResumo(b.dataResumo) ?? ''),
);

const modalidades: DadosModalidade[] = emOrdem.map((m, i) => ({
  slug: m.slug,
  nome: m.nome,
  descricao: null,
  local: m.local,
  dataResumo: m.dataResumo,
  horarioResumo: m.horarioResumo,
  dataProva: dataProvaDoResumo(m.dataResumo),
  contatoNome: m.contatoNome,
  contatoWhatsapp: m.contatoWhatsapp,
  cor: CORES_ONDA[i % CORES_ONDA.length],
  icone: pictogramaDe(m) === null ? 'pessoas' : 'bola',
  pictograma: pictogramaDe(m),
  tipo: m.tipo,
  documentos: DOCUMENTOS_FESTIVAL,
  categorias: m.categorias.map((c) => ({
    slug: c.slug,
    nome: c.nome,
    descricao: null,
    genero: 'livre',
    atletasMin: c.atletasMin,
    atletasMax: c.atletasMax,
    limiteVagas: c.limiteVagas,
    idadeMinima: c.idadeMinima ?? null,
    idadeMaxima: c.idadeMaxima ?? null,
  })),
}));

const datasProva = modalidades
  .map((m) => m.dataProva)
  .filter((d): d is string => d !== null)
  .sort();
const dataInicio = datasProva[0];
const dataFim = datasProva[datasProva.length - 1];

export const FESTIVAL_2027: DadosEvento = {
  id: ID_FESTIVAL_2027,
  slug: 'festival-de-verao-2027',
  nome: 'Festival de Verão Saquarema',
  edicao: String(ANO),
  resumo: 'Provas e aulões na praia e na lagoa durante todo o mês de janeiro, com inscrição gratuita.',
  periodo: periodoPorExtenso(dataInicio, dataFim),
  local: 'Praias de Saquarema, RJ',
  dataInicio,
  dataFim,
  destaque: true,
  publicado: true,
  identidade: { corPrincipal: '#ec1270', corTexto: '#ffffff', logo: '/marca/logo-festival.png' },
  modalidades,
};
