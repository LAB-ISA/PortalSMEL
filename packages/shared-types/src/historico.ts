/** Histórico do painel: quem aprovou, recusou, cancelou ou mudou vagas e documentos, e quando. */

export const TIPOS_ACAO_ADMIN = [
  'documento_aprovado',
  'documento_recusado',
  'inscricao_cancelada',
  'fila_chamada',
  'matricula_cancelada',
  'vagas_alteradas',
  'documentos_alterados',
  'turma_criada',
  'turma_editada',
  'chaveamento_sorteado',
  'chaveamento_regras',
  'prova_montada',
  'prova_bateria',
  'participante_substituido',
  'placar_lancado',
  'placar_parcial',
  'placar_finalizado',
  'placar_corrigido',
  'placar_apagado',
  'placar_importado',
  'placar_iniciado',
  'placar_pausado',
  'placar_retomado',
  'placar_assumido',
  'placar_liberado',
  'placar_correcao_solicitada',
  'placar_correcao_aprovada',
  'placar_correcao_recusada',
  'confirmacao_reenviada',
  'conta_desbloqueada',
  'conta_excluida',
  'foto_enviada',
  'foto_removida',
  'pessoa_consultada',
] as const;
export type TipoAcaoAdmin = (typeof TIPOS_ACAO_ADMIN)[number];

export const ROTULO_ACAO_ADMIN: Record<TipoAcaoAdmin, string> = {
  documento_aprovado: 'Documento aprovado',
  documento_recusado: 'Documento recusado',
  inscricao_cancelada: 'Inscrição cancelada',
  fila_chamada: 'Chamada da fila',
  matricula_cancelada: 'Matrícula cancelada',
  vagas_alteradas: 'Vagas alteradas',
  documentos_alterados: 'Documentos pedidos alterados',
  turma_criada: 'Turma criada',
  turma_editada: 'Turma editada',
  chaveamento_sorteado: 'Sorteio do chaveamento',
  chaveamento_regras: 'Forma de disputa',
  prova_montada: 'Baterias da prova',
  prova_bateria: 'Resultado de bateria',
  participante_substituido: 'Substituição no chaveamento',
  placar_lancado: 'Placar lançado',
  placar_parcial: 'Partida em andamento (placar parcial)',
  placar_finalizado: 'Partida finalizada',
  placar_corrigido: 'Placar corrigido',
  placar_apagado: 'Placar apagado',
  placar_importado: 'Placar importado',
  placar_iniciado: 'Partida iniciada',
  placar_pausado: 'Partida pausada',
  placar_retomado: 'Partida retomada',
  placar_assumido: 'Controle assumido',
  placar_liberado: 'Controle liberado',
  placar_correcao_solicitada: 'Correção solicitada',
  placar_correcao_aprovada: 'Correção aprovada',
  placar_correcao_recusada: 'Correção recusada',
  confirmacao_reenviada: 'Confirmação de e-mail reenviada',
  conta_desbloqueada: 'Login desbloqueado',
  conta_excluida: 'Conta excluída a pedido',
  foto_enviada: 'Foto enviada à galeria',
  foto_removida: 'Foto removida da galeria',
  pessoa_consultada: 'Conta consultada pelo CPF no balcão',
};

export type AlvoAcaoAdmin = 'documento' | 'inscricao' | 'categoria' | 'modalidade' | 'turma' | 'matricula' | 'pessoa' | 'foto';

export interface AcaoAdminItem {
  id: string;
  tipo: TipoAcaoAdmin;
  alvo: AlvoAcaoAdmin;
  alvoId: string;
  descricao: string;
  /** Quem fez (o nome fica guardado mesmo que a conta seja desativada). */
  admin: string;
  adminId: string | null;
  /** ISO */
  quando: string;
}

export interface PaginaHistoricoAdmin {
  itens: AcaoAdminItem[];
  total: number;
  pagina: number;
  porPagina: number;
  /** Quem aparece no histórico, para o filtro por pessoa. */
  pessoas: { id: string; nome: string }[];
}
