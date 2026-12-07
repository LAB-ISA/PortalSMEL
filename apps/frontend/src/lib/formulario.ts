/** Estado devolvido pelas Server Actions dos formulários (useActionState). */
export interface EstadoFormulario {
  erro?: string;
  erros?: Record<string, string>;
  ok?: boolean;
  mensagem?: string;
  email?: string;
  naoConfirmado?: boolean;
  /** Valores digitados, para o formulário não perder o que a pessoa escreveu quando há erro (React limpa o form após a ação). */
  valores?: Record<string, string>;
}

export const estadoInicial: EstadoFormulario = {};
