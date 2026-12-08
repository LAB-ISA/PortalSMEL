// Tipos do domínio. O que a API de conteúdo entrega vem de @festival-de-verao/shared-types;
// aqui ficam os tipos de inscrição e documento (ainda fictícios) e o que é só visual.
export type {
  Categoria,
  CorOnda,
  Evento,
  FaseMataMata,
  FotoCapa,
  Formato,
  Grupo,
  IconeConteudo,
  IdPictograma,
  IdentidadeVisual,
  Jogo,
  Modalidade,
  Noticia,
  Projeto,
  Redes,
  Resultado,
  SituacaoEvento,
  SituacaoModalidade,
  Turma,
} from "@festival-de-verao/shared-types";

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
  | "pausar"
  | "tocar"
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
