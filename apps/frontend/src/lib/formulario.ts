/** Estado devolvido pelas Server Actions dos formulários (useActionState). */
export interface EstadoFormulario {
  erro?: string;
  erros?: Record<string, string>;
  ok?: boolean;
  mensagem?: string;
  email?: string;
  naoConfirmado?: boolean;
}

export const estadoInicial: EstadoFormulario = {};
