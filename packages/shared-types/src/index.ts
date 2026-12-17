// Tipos compartilhados entre apps/api e apps/web (contrato da API).
// O front ainda usa a proposta de contrato em apps/web/src/lib/tipos.ts para o que não foi integrado;
// a cada etapa de integração, os tipos que os dois lados precisam enxergar iguais vêm para cá.

export interface ApiErrorBody {
  statusCode: number;
  message: string | string[];
  error?: string;
  /** Código de máquina para o front decidir o que mostrar (ex.: EMAIL_NAO_CONFIRMADO). */
  codigo?: string;
}

export interface MensagemApi {
  message: string;
}

export const CODIGO_EMAIL_NAO_CONFIRMADO = 'EMAIL_NAO_CONFIRMADO';
/**
 * Cadastro recusado porque o e-mail ou o CPF já existem. É o mesmo código para os dois casos e para quem já confirmou ou
 * não, então não revela nada: só deixa a tela oferecer o reenvio da confirmação (que também não revela se a conta existe).
 */
export const CODIGO_CADASTRO_RECUSADO = 'CADASTRO_RECUSADO';

/** Login do painel: o código por e-mail venceu, já foi usado ou teve erros demais. A pessoa volta para a senha. */
export const CODIGO_PAINEL_VENCIDO = 'CODIGO_PAINEL_VENCIDO';

/** Números da política de privacidade que vêm da configuração da API (`GET /privacidade`). */
export interface PrivacidadePublica {
  /** Dias que um documento sem uso fica guardado antes de ser apagado (`DOCUMENTOS_RETENCAO_DIAS`). */
  diasRetencaoDocumentos: number;
}

// ---------- conta do cidadão ----------

export type Genero = 'FEMININO' | 'MASCULINO' | 'OUTRO' | 'NAO_INFORMADO';

export interface PerfilUsuario {
  id: string;
  nomeCompleto: string;
  cpf: string;
  email: string;
  /** AAAA-MM-DD */
  dataNascimento: string;
  telefone: string | null;
  cidade: string | null;
  /** Opcional (relatório de prestação de contas). */
  bairro: string | null;
  genero: Genero | null;
}

export interface AuthUsuarioResposta {
  accessToken: string;
  user: PerfilUsuario;
}

export interface Dependente {
  id: string;
  nomeCompleto: string;
  cpf: string;
  /** AAAA-MM-DD */
  dataNascimento: string;
  genero: Genero | null;
}

// ---------- documentos do perfil ----------

export type StatusDocumentoPessoa = 'EM_ANALISE' | 'APROVADO' | 'RECUSADO';

export interface TipoDocumentoResumo {
  id: string;
  slug: string;
  nome: string;
  descricao: string | null;
  reaproveitavel: boolean;
}

/** Tipo de documento no painel: inclui os desativados e onde cada um é pedido. */
export interface TipoDocumentoAdmin extends TipoDocumentoResumo {
  ativo: boolean;
  /** Modalidades ("Surf (Festival de Verão)") e turmas ("Projeto · Turma") que pedem este documento. */
  emUso: string[];
}

export interface DocumentoPessoaResumo {
  id: string;
  tipoSlug: string;
  nomeArquivo: string;
  /** ISO */
  enviadoEm: string;
  status: StatusDocumentoPessoa;
  motivoRecusa: string | null;
}

export interface PessoaDoPerfil {
  tipo: 'titular' | 'dependente';
  id: string;
  nome: string;
}

export interface DocumentosDoPerfil {
  /** Só os tipos reaproveitáveis e ativos, na ordem de exibição. */
  tipos: TipoDocumentoResumo[];
  /** Titular primeiro, depois cada dependente. */
  pessoas: { pessoa: PessoaDoPerfil; documentos: DocumentoPessoaResumo[] }[];
  limiteBytes: number;
}

// ---------- painel ----------

export interface AdminLogado {
  id: string;
  nome: string;
  email: string;
  role: 'ADMIN' | 'GESTOR_MODALIDADE';
  /** Senha provisória definida pela administração: precisa trocar antes de usar o painel. */
  deveTrocarSenha?: boolean;
  /** Emergência: o código por e-mail do login está desligado (PAINEL_CODIGO_EMAIL). O painel mostra uma faixa de aviso. */
  codigoEmailDesligado?: boolean;
}

/** Gestor de modalidade como a tela Gestores do painel recebe (`GET /admin/gestores`). */
export interface GestorAdmin {
  id: string;
  nome: string;
  email: string;
  ativo: boolean;
  /** Ainda não trocou a senha provisória. */
  deveTrocarSenha: boolean;
  modalidadesCoordenadas: { id: string; nome: string; slug: string }[];
}

export interface AuthAdminResposta {
  accessToken: string;
  admin: AdminLogado;
}

export type RespostaLoginUnico =
  | ({ tipo: 'usuario' } & AuthUsuarioResposta)
  | ({ tipo: 'admin' } & AuthAdminResposta)
  /** Painel sem aparelho lembrado: o código foi para o e-mail; o token só sai em `POST /auth/login/codigo`. */
  | { tipo: 'codigo'; desafio: string; emailMascarado: string };

/** Resposta do código certo: o token do painel e o token do aparelho lembrado (cookie de 30 dias). */
export type RespostaCodigoPainel = { tipo: 'admin' } & AuthAdminResposta & { aparelho: string };

// ---------- conteúdo público ----------

export * from './conteudo';
export * from './resultados';
export * from './inscricoes';
export * from './matriculas';
export * from './painel-festival';
export * from './busca';
export * from './historico';
export * from './prestacao-contas';
export * from './notificacoes';
export * from './chaveamento';
export * from './chave-participante';
export * from './placar';
export * from './estrutura';
export * from './atendimento';
export * from './avaliacoes';
export * from './historico-atleta';
export * from './galeria';
export * from './senha';
export * from './links-aviso';
export * from './janela-inscricao';
export * from './sets';
export * from './prova';
