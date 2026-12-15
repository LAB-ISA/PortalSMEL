// Contratos compartilhados do Painel do Festival (Etapa 5).
import type { StatusDocumentoPessoa } from './index';
import type { StatusInscricao } from './inscricoes';

export type PresencaDiaApi = 'PENDENTE' | 'PRESENTE' | 'FALTOU';

export interface CategoriaQuaseLotada {
  categoriaId: string;
  modalidade: string;
  /** Para o painel abrir as categorias e vagas da modalidade. */
  modalidadeSlug: string;
  categoria: string;
  vagas: number;
  ocupadas: number;
}

export interface ResumoPendenciasEvento {
  eventoSlug: string;
  documentosPendentes: number;
  listaEspera: number;
  inscricoesTotal: number;
  /** Convocações da fila cujo prazo de confirmação vence nas próximas 24 h. */
  filaVencendo: number;
  /** Inscrições cujo prazo de 7 dias vence nas próximas 24 h. */
  prazosVencendo: number;
  /** Categorias com vaga, mas quase sem (ver `quaseLotada` no back). */
  categoriasQuaseLotadas: CategoriaQuaseLotada[];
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

export interface DocumentoIntegrantePainel {
  tipoSlug: string;
  tipo: string;
  reaproveitavel: boolean;
  status: 'pendente' | 'em_analise' | 'aprovado' | 'recusado';
  motivo?: string;
  documentoId?: string;
  nomeArquivo?: string;
  mimeType?: string;
  /** ISO */
  enviadoEm?: string;
}

export interface IntegrantePainelItem {
  id: string;
  nome: string;
  situacao: 'CONFIRMADO' | 'AGUARDANDO_AUTORIZACAO';
  ehResponsavel: boolean;
  menor: boolean;
  dependente: boolean;
  /** Mascarado (`***.456.789-**`, LGPD); null para quem não tem CPF cadastrado. Serve à busca do check-in. */
  cpf: string | null;
  /** AAAA-MM-DD */
  dataNascimento: string;
  camiseta: string | null;
  email: string | null;
  telefone: string | null;
  cidade: string | null;
  responsavelNome: string | null;
  /** Mascarado, como `cpf`. */
  responsavelCpf: string | null;
  responsavelParentesco: string | null;
  responsavelEmail: string | null;
  /** ISO */
  autorizadoEm: string | null;
  documentos: DocumentoIntegrantePainel[];
}

export interface InscricaoPainelItem {
  id: string;
  protocolo: string;
  status: StatusInscricao;
  presencaDia: PresencaDiaApi;
  posicaoFilaEspera: number | null;
  atleta: string;
  email: string;
  telefone: string | null;
  cidade: string | null;
  emergenciaNome: string | null;
  emergenciaTelefone: string | null;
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
  documentosEmAnalise: number;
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
