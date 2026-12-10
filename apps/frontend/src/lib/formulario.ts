/** Estado devolvido pelas Server Actions dos formulários (useActionState). */
export interface EstadoFormulario {
  erro?: string;
  erros?: Record<string, string>;
  ok?: boolean;
  mensagem?: string;
  email?: string;
  naoConfirmado?: boolean;
  /** Cadastro recusado (e-mail ou CPF já existem): a tela oferece o reenvio da confirmação. */
  cadastroRecusado?: boolean;
  /** Pergunta da API antes de uma mudança com efeito em quem já está inscrito; a tela pede confirmação e manda de novo. */
  confirmar?: string;
  /** Valores digitados, para o formulário não perder o que a pessoa escreveu quando há erro (React limpa o form após a ação). */
  valores?: Record<string, string>;
}

export const estadoInicial: EstadoFormulario = {};
