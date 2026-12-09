// Contratos compartilhados do Painel do Festival (Etapa 5).
import type { StatusDocumentoPessoa } from './index';
import type { StatusInscricao } from './inscricoes';

export type PresencaDiaApi = 'PENDENTE' | 'PRESENTE' | 'FALTOU';

export interface ResumoPendenciasEvento {
  eventoSlug: string;
  documentosPendentes: number;
  listaEspera: number;
  inscricoesTotal: number;
}

export interface DashboardEventoResumo {
  totalModalidades: number;
  totalCategorias: number;
  totalVagasOfertadas: number;
  vagasOcupadas: number;
  vagasDisponiveis: number;
  pendenteDocumentosMaisDe3Dias: number;
  porStatus: Record<StatusInscricao, number>;
}

export interface IntegrantePainelItem {
  id: string;
  nome: string;
  situacao: 'CONFIRMADO' | 'AGUARDANDO_AUTORIZACAO';
  ehResponsavel: boolean;
  menor: boolean;
  dependente: boolean;
  /** Só os dígitos; null para quem não tem CPF cadastrado. Serve à busca do check-in. */
  cpf: string | null;
}

export interface InscricaoPainelItem {
  id: string;
  protocolo: string;
  status: StatusInscricao;
  presencaDia: PresencaDiaApi;
  posicaoFilaEspera: number | null;
  atleta: string;
  email: string;
  equipe: string | null;
  representanteNaEquipe: boolean;
  modalidadeSlug: string;
  modalidadeNome: string;
  categoriaId: string;
  categoriaNome: string;
  temMenor: boolean;
  motivoCancelamento: string | null;
  /** ISO */
  criadaEm: string;
  /** ISO */
  prazoEm: string | null;
  /** ISO */
  filaConfirmarAte: string | null;
  documentosOk: number;
  documentosTotal: number;
  integrantes: IntegrantePainelItem[];
}

export type EscopoDocumentoAnalise = 'PERFIL' | 'INSCRICAO' | 'MATRICULA';

export interface DocumentoAnaliseAdmin {
  id: string;
  tipo: string;
  atleta: string;
  escopo: EscopoDocumentoAnalise;
  vinculos: string[];
  status: StatusDocumentoPessoa;
  motivoRecusa: string | null;
  mimeType: string;
  nomeArquivo: string;
  /** ISO */
  enviadoEm: string;
}

export interface RelatorioEventoAdmin {
  eventoSlug: string;
  totalInscricoes: number;
  confirmadas: number;
  menores: number;
  moradoresSaquarema: number;
  mediaPorDia: number;
  inscricoesPorDia: { dia: string; total: number }[];
  generoPorModalidade: { modalidade: string; feminino: number; masculino: number }[];
  faixasEtarias: { faixa: string; total: number }[];
  cidadesTop: { cidade: string; total: number }[];
  resumoStatus: { status: StatusInscricao; total: number }[];
}

export interface PromocaoFilaManualResposta {
  id: string;
  protocolo: string;
  status: StatusInscricao;
  message: string;
}

/** Aviso em massa enviado pela organização (histórico do painel). */
export interface AvisoInscritosAdmin {
  id: string;
  assunto: string;
  mensagem: string;
  enviadoPor: string;
  modalidade: string;
  /** null = todas as categorias da modalidade. */
  categoria: string | null;
  incluiuListaEspera: boolean;
  destinatarios: number;
  enviados: number;
  pendentes: number;
  falhas: number;
  /** ISO */
  criadoEm: string;
}

/** Pessoa encontrada ou criada no balcão (inscrição presencial). */
export interface PessoaBalcao {
  id: string;
  nomeCompleto: string;
  /** AAAA-MM-DD */
  dataNascimento: string;
  /** Mascarado (ex.: ma***@gmail.com); null quando a conta não tem e-mail. */
  email: string | null;
}
