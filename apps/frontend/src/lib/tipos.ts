// Tipos do domínio. Servem de proposta de contrato para a futura API.

export type Formato = "individual" | "dupla" | "equipe";

export type CorOnda = "turquesa" | "amarelo" | "laranja" | "magenta" | "roxo" | "ciano";

export type SituacaoModalidade = "aberta" | "em_breve" | "encerrada";

export type SituacaoEvento = "aberto" | "em_breve" | "encerrado";

/** Cores e logo próprios de um evento (ex.: o Festival). Sem identidade, a página usa as cores da Prefeitura. */
export interface IdentidadeVisual {
  corPrincipal: string;
  corTexto: string;
  logo?: string;
}

export interface Evento {
  id: string;
  slug: string;
  nome: string;
  edicao: string;
  resumo: string;
  periodo: string;
  local: string;
  inscricoesAte: string;
  /** Datas em ISO (AAAA-MM-DD). */
  dataInicio: string;
  dataFim: string;
  situacao: SituacaoEvento;
  destaque?: boolean;
  /** Foto de capa (URL). Por enquanto fictícia; trocar pelas fotos da Secretaria. */
  imagem?: string;
  identidade?: IdentidadeVisual;
  modalidades: Modalidade[];
}

export interface Categoria {
  id: string;
  nome: string;
  descricao: string;
  faixaEtaria: string;
  genero: "masculino" | "feminino" | "misto" | "livre";
  vagas: number;
  inscritos: number;
  listaEspera: number;
}

export interface Modalidade {
  id: string;
  slug: string;
  nome: string;
  formato: Formato;
  atletasMin: number;
  atletasMax: number;
  descricao: string;
  local: string;
  data: string;
  horario: string;
  idadeMinima: number;
  cor: CorOnda;
  icone: NomeIcone;
  /** Ícone esportivo do banco de ícones (public/icones/modalidades). Quando existe, substitui `icone` no site e no painel. */
  pictograma?: IdPictograma;
  situacao: SituacaoModalidade;
  documentos: string[];
  categorias: Categoria[];
  responsavel: string;
  /** Slug do evento ao qual a modalidade pertence. */
  eventoSlug: string;
  /** Dia da prova em ISO (AAAA-MM-DD); usado no calendário. */
  dataISO: string;
}

/** Turma de um projeto ou escolinha (matrícula contínua). */
export interface Turma {
  id: string;
  nome: string;
  diasSemana: string[];
  horario: string;
  local: string;
  faixaEtaria: string;
  vagas: number;
  inscritos: number;
  listaEspera: number;
  matriculasAbertas: boolean;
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
  icone: NomeIcone;
  /** Foto de capa (URL). */
  imagem?: string;
  turmas: Turma[];
}

export interface Noticia {
  slug: string;
  titulo: string;
  dataISO: string;
  resumo: string;
  paragrafos: string[];
  /** Foto da notícia (URL). */
  imagem?: string;
  eventoSlug?: string;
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
  golsMandante?: number;
  golsVisitante?: number;
  penaltis?: { mandante: number; visitante: number };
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

export interface Resultado {
  eventoSlug: string;
  modalidadeSlug: string;
  categoria: string;
  /** Classificação final (pódio e demais colocados). */
  classificacao: { posicao: number; nome: string }[];
  /** Fase de grupos (só em modalidades com jogos, como o futsal). */
  grupos?: Grupo[];
  mataMata?: FaseMataMata[];
}

export type StatusInscricao =
  | "confirmada"
  | "em_analise"
  | "pendente_documentos"
  | "aguardando_equipe"
  | "aguardando_autorizacao"
  | "lista_espera"
  | "recusada"
  | "cancelada";

export type StatusDocumento = "aprovado" | "em_analise" | "recusado" | "pendente";

export interface DocumentoParticipante {
  id: string;
  tipo: string;
  tipoSlug: string;
  /** Titular ou dependente dono do documento. */
  pessoaId: string;
  /** Pedido por alguma inscrição ativa: só esses entram no aviso de envio pendente. */
  exigido: boolean;
  arquivo?: string;
  enviadoEm?: string;
  status: StatusDocumento;
  motivo?: string;
  inscricoes: string[];
}

export interface MembroEquipe {
  nome: string;
  email: string;
  situacao: "confirmado" | "convite_enviado" | "falta_autorizacao";
  capitao?: boolean;
}

export interface EventoLinhaDoTempo {
  data: string;
  titulo: string;
  descricao?: string;
  feito: boolean;
}

export interface InscricaoParticipante {
  id: string;
  protocolo: string;
  modalidadeSlug: string;
  categoriaId: string;
  status: StatusInscricao;
  criadaEm: string;
  equipe?: { nome: string; membros: MembroEquipe[] };
  posicaoEspera?: number;
  linhaDoTempo: EventoLinhaDoTempo[];
}

export interface InscricaoAdmin {
  id: string;
  protocolo: string;
  atleta: string;
  idade: number;
  cidade: string;
  modalidadeSlug: string;
  categoriaId: string;
  equipe?: string;
  status: StatusInscricao;
  documentos: { ok: number; total: number };
  criadaEm: string;
}

export interface DocumentoAnalise {
  id: string;
  atleta: string;
  idade: number;
  tipo: string;
  modalidadeSlug: string;
  categoriaId: string;
  enviadoEm: string;
  arquivo: string;
  status: StatusDocumento;
  motivo?: string;
}

export interface PessoaEspera {
  id: string;
  posicao: number;
  atleta: string;
  equipe?: string;
  modalidadeSlug: string;
  categoriaId: string;
  entrouEm: string;
  contato: string;
}

/** Ícones esportivos do banco de ícones do portal (pasta 1-icones do cofre). */
export type IdPictograma = "surf" | "bodysurf" | "natacao" | "futevolei" | "volei-de-praia" | "volei" | "beach-tennis" | "futmesa";

export type NomeIcone =
  | "calendario"
  | "pino"
  | "relogio"
  | "pessoas"
  | "cracha"
  | "certidao"
  | "email"
  | "alerta"
  | "check"
  | "bola"
  | "ondas"
  | "sol"
  | "baixar"
  | "compartilhar"
  | "whatsapp"
  | "instagram"
  | "acessibilidade"
  | "menu"
  | "fechar"
  | "busca"
  | "seta"
  | "setaBaixo"
  | "mais"
  | "lixo"
  | "documento"
  | "olho"
  | "casa"
  | "sino"
  | "imprimir"
  | "joinha"
  | "parar"
  | "escudo"
  | "sair"
  | "grafico"
  | "fila"
  | "editar"
  | "upload"
  | "camadas"
  | "remo"
  | "raquete"
  | "trofeu";
