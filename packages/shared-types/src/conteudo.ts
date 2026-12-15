// Contrato do conteúdo público (eventos, modalidades, projetos, notícias e resultados).
// Datas de dia trafegam como AAAA-MM-DD. Campo opcional é sempre `T | null` (nunca ausente).

import type { DocumentoDaTurma } from './matriculas';

export const FORMATOS = ['individual', 'dupla', 'equipe'] as const;
export type Formato = (typeof FORMATOS)[number];

export const CORES_ONDA = ['turquesa', 'amarelo', 'laranja', 'magenta', 'roxo', 'ciano'] as const;
export type CorOnda = (typeof CORES_ONDA)[number];

/** Ícones esportivos do banco de ícones do portal (public/icones/modalidades). */
export const PICTOGRAMAS = [
  'surf',
  'bodysurf',
  'natacao',
  'futevolei',
  'volei-de-praia',
  'volei',
  'beach-tennis',
  'futmesa',
  'altinha',
  'bodyboard',
  'skimboard',
  'sup',
  'canoa-oc6',
  'canoagem-de-velocidade',
] as const;
export type IdPictograma = (typeof PICTOGRAMAS)[number];

/** Ícones de traço usados por modalidade e projeto sem desenho próprio. */
export const ICONES_CONTEUDO = ['ondas', 'remo', 'bola', 'raquete', 'pessoas', 'sol'] as const;
export type IconeConteudo = (typeof ICONES_CONTEUDO)[number];

/** Competição (com categorias e inscrição) ou aulão (atividade aberta das academias parceiras). Escolhido no painel. */
export const TIPOS_MODALIDADE = ['competicao', 'aulao'] as const;
export type TipoModalidade = (typeof TIPOS_MODALIDADE)[number];

export const GENEROS_CATEGORIA = ['masculino', 'feminino', 'misto', 'livre'] as const;
export type GeneroCategoria = (typeof GENEROS_CATEGORIA)[number];

/** Páginas que têm foto de capa trocável pelo painel. */
export const CHAVES_FOTO_CAPA = ['eventos', 'projetos', 'noticias', 'calendario', 'resultados'] as const;
export type ChaveFotoCapa = (typeof CHAVES_FOTO_CAPA)[number];

export type SituacaoModalidade = 'aberta' | 'em_breve' | 'encerrada';

export type SituacaoEvento = 'aberto' | 'em_breve' | 'encerrado';

/** Cores e logo próprios de um evento (ex.: o Festival). Sem identidade, a página usa as cores da Prefeitura. */
export interface IdentidadeVisual {
  corPrincipal: string;
  corTexto: string;
  logo: string | null;
}

export interface Categoria {
  id: string;
  slug: string;
  nome: string;
  descricao: string;
  faixaEtaria: string;
  idadeMinima: number | null;
  idadeMaxima: number | null;
  atletasMin: number;
  atletasMax: number;
  genero: GeneroCategoria;
  vagas: number;
  inscritos: number;
  listaEspera: number;
  /** Janela efetiva (a do evento somada à da categoria), ISO 8601; `null` = sem limite daquele lado. */
  abreEm: string | null;
  fechaEm: string | null;
  /** `false` = fechada à mão no painel. */
  inscricoesAbertas: boolean;
}

export interface Modalidade {
  id: string;
  slug: string;
  nome: string;
  formato: Formato;
  /** Competição ou aulão (o site filtra por isso). */
  tipo: TipoModalidade;
  atletasMin: number;
  atletasMax: number;
  descricao: string;
  local: string;
  data: string;
  horario: string;
  idadeMinima: number;
  cor: CorOnda;
  icone: IconeConteudo;
  /** Ícone esportivo do banco de ícones. Quando existe, substitui `icone` no site e no painel. */
  pictograma: IdPictograma | null;
  /** Foto de capa enviada pelo painel (URL). Sem ela, o site usa a foto do código ou a cor da modalidade. */
  imagem: string | null;
  /** Texto alternativo da foto de capa. */
  imagemDescricao: string | null;
  situacao: SituacaoModalidade;
  documentos: string[];
  categorias: Categoria[];
  responsavel: string;
  /** Slug do evento ao qual a modalidade pertence. */
  eventoSlug: string;
  /** Dia da prova (AAAA-MM-DD); usado no calendário. */
  dataISO: string;
}

export interface Evento {
  id: string;
  slug: string;
  nome: string;
  edicao: string;
  resumo: string;
  periodo: string;
  local: string;
  /** AAAA-MM-DD. */
  inscricoesAte: string | null;
  /** Abertura e fechamento das inscrições do evento inteiro (ISO 8601), definidos no painel. */
  abreEm: string | null;
  fechaEm: string | null;
  /** AAAA-MM-DD. */
  dataInicio: string;
  dataFim: string;
  situacao: SituacaoEvento;
  destaque: boolean;
  publicado: boolean;
  /** Foto de capa (URL). */
  imagem: string | null;
  identidade: IdentidadeVisual | null;
  modalidades: Modalidade[];
}

/** Turma de um projeto ou escolinha (matrícula contínua). */
export interface Turma {
  id: string;
  nome: string;
  diasSemana: string[];
  horario: string;
  local: string;
  faixaEtaria: string;
  idadeMinima: number | null;
  idadeMaxima: number | null;
  vagas: number;
  inscritos: number;
  listaEspera: number;
  matriculasAbertas: boolean;
  /** Documentos pedidos na matrícula (a API sempre manda; opcional só para os dados de exemplo do front). */
  documentos?: DocumentoDaTurma[];
}

export interface Projeto {
  id: string;
  slug: string;
  nome: string;
  resumo: string;
  descricao: string;
  publico: string;
  responsavel: string;
  contatoWhatsapp: string;
  icone: IconeConteudo;
  ativo: boolean;
  /** Foto de capa (URL). */
  imagem: string | null;
  turmas: Turma[];
}

export interface Noticia {
  id: string;
  slug: string;
  titulo: string;
  /** AAAA-MM-DD. */
  dataISO: string;
  resumo: string;
  paragrafos: string[];
  publicada: boolean;
  /** Foto da notícia (URL). */
  imagem: string | null;
  eventoSlug: string | null;
}

/** Jogo de um campeonato. Sem placar, o jogo ainda não aconteceu (não conta na tabela). */
export interface Jogo {
  id: string;
  rodada: number;
  /** Data em ISO (AAAA-MM-DD). */
  dataISO: string;
  horario: string;
  local: string;
  mandante: string;
  visitante: string;
  golsMandante: number | null;
  golsVisitante: number | null;
  penaltis: { mandante: number; visitante: number } | null;
}

/** Grupo da fase de grupos: todos jogam contra todos; os `classificados` primeiros seguem para o mata-mata. */
export interface Grupo {
  nome: string;
  equipes: string[];
  classificados: number;
  jogos: Jogo[];
}

export interface FaseMataMata {
  nome: string;
  jogos: Jogo[];
}

/**
 * Um colocado da classificação final. `inscricaoId` só o servidor preenche e nunca sai da API (liga a colocação ao
 * histórico do atleta); o painel recebe só `ligado`.
 */
export interface Colocacao {
  posicao: number;
  nome: string;
  inscricaoId?: string;
  ligado?: boolean;
}

export interface Resultado {
  eventoSlug: string;
  modalidadeSlug: string;
  categoriaId: string;
  categoria: string;
  publicado: boolean;
  /** Classificação final (pódio e demais colocados). */
  classificacao: Colocacao[];
  /** Só no painel: nomes das inscrições confirmadas da categoria (sugestões da classificação final). */
  inscritos?: string[];
  /** Fase de grupos (só em modalidades com jogos, como o futsal). */
  grupos: Grupo[] | null;
  mataMata: FaseMataMata[] | null;
  /** Só no painel: grupos e mata-mata vêm do chaveamento (placares lançados lá; aqui ficam só para ver). */
  doChaveamento?: boolean;
}

export interface FotoCapa {
  chave: ChaveFotoCapa;
  url: string;
  descricao: string;
}

export interface Redes {
  instagram: string | null;
}
