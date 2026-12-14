/** Atendimento no painel (só admin geral): a pessoa que procura a Secretaria por telefone ou no balcão. */

export interface PessoaAtendimento {
  id: string;
  nomeCompleto: string;
  email: string;
  /** Só os 6 dígitos do meio: ***.456.789-** */
  cpfMascarado: string;
  /** AAAA-MM-DD */
  dataNascimento: string;
  telefone: string | null;
  emailConfirmado: boolean;
  /** Conta feita no balcão sem e-mail (`<cpf>@sem-email.invalid`): não recebe e-mail. */
  semEmail: boolean;
  /** ISO, só enquanto o login estiver bloqueado por senha errada. */
  bloqueadaAte: string | null;
  /** ISO */
  criadaEm: string;
  inscricoesAtivas: number;
  matriculasAtivas: number;
  dependentes: number;
}

/** Busca do atendimento: nome, CPF (só números) ou e-mail; mínimo de 3 caracteres. */
export const BUSCA_ATENDIMENTO_MIN = 3;
