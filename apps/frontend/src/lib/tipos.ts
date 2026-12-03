// Tipos do domínio. Servem de proposta de contrato para a futura API.

export type Formato = "individual" | "dupla" | "equipe";

export type CorOnda = "turquesa" | "amarelo" | "laranja" | "magenta" | "roxo" | "ciano";

export type SituacaoModalidade = "aberta" | "em_breve" | "encerrada";

export interface Evento {
  nome: string;
  edicao: string;
  periodo: string;
  local: string;
  inscricoesAte: string;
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
  situacao: SituacaoModalidade;
  documentos: string[];
  categorias: Categoria[];
  responsavel: string;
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
  | "raquete";
