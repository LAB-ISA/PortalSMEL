/** Do que trata a notificação; o site escolhe o ícone por aqui. */
export type TipoNotificacao =
  | 'prova'
  | 'documentos'
  | 'vaga'
  | 'inscricao'
  | 'equipe'
  | 'documento_aprovado'
  | 'documento_recusado'
  | 'aviso';

/** Uma notificação da conta, montada a partir das inscrições, dos documentos e dos avisos da Secretaria. */
export interface Notificacao {
  /** Estável entre pedidos (serve de key e identifica o fato). */
  chave: string;
  tipo: TipoNotificacao;
  titulo: string;
  detalhe: string;
  /** Quando aconteceu (ISO). */
  data: string;
  /** Onde resolver ou ver mais. */
  href: string;
  /** Rótulo do link, quando há uma ação a fazer ("Enviar documentos", "Confirmar vaga"). */
  acao?: string;
  /** Pede atenção agora (prova hoje, prazo vencendo, vaga para confirmar). */
  urgente: boolean;
  lida: boolean;
}

export interface NotificacoesDaConta {
  itens: Notificacao[];
  naoLidas: number;
}
