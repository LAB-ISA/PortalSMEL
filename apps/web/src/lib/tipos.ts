// Tipos do domínio. O que a API de conteúdo entrega vem de @festival-de-verao/shared-types;
// aqui ficam os tipos de inscrição e documento e o que é só visual.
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
  TipoModalidade,
  Turma,
} from "@festival-de-verao/shared-types";

export type { StatusInscricao } from "@festival-de-verao/shared-types";
export type { StatusDocumentoExigido as StatusDocumento } from "@festival-de-verao/shared-types";
import type { StatusDocumentoExigido as StatusDocumento, StatusInscricao } from "@festival-de-verao/shared-types";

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
  | "camera"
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
  | "chevron"
  | "escudo"
  | "sair"
  | "grafico"
  | "fila"
  | "editar"
  | "upload"
  | "camadas"
  | "remo"
  | "raquete"
  | "trofeu"
  | "chave"
  | "lista";
