/** Checklist de estrutura do evento: material a pedir (com quantidade e situação) e tarefas da organização. */

export const GRUPOS_ESTRUTURA = ['camisas', 'tendas', 'esportivo', 'som', 'saude', 'alimentacao', 'outros'] as const;
export type GrupoEstrutura = (typeof GRUPOS_ESTRUTURA)[number];

export const ROTULO_GRUPO_ESTRUTURA: Record<GrupoEstrutura, string> = {
  camisas: 'Camisas e uniformes',
  tendas: 'Toldos, tendas e mobiliário',
  esportivo: 'Material esportivo',
  som: 'Som, luz e energia',
  saude: 'Saúde e segurança',
  alimentacao: 'Água e alimentação',
  outros: 'Outros',
};

export const SITUACOES_ITEM_ESTRUTURA = ['A_PEDIR', 'PEDIDO', 'RECEBIDO'] as const;
export type SituacaoItemEstrutura = (typeof SITUACOES_ITEM_ESTRUTURA)[number];

export const ROTULO_SITUACAO_ITEM: Record<SituacaoItemEstrutura, string> = {
  A_PEDIR: 'A pedir',
  PEDIDO: 'Pedido',
  RECEBIDO: 'Recebido',
};

export interface ItemEstrutura {
  id: string;
  grupo: GrupoEstrutura;
  nome: string;
  quantidade: number;
  unidade: string | null;
  situacao: SituacaoItemEstrutura;
  fornecedor: string | null;
  observacao: string | null;
}

export interface TarefaEstrutura {
  id: string;
  titulo: string;
  responsavel: string | null;
  /** AAAA-MM-DD */
  prazo: string | null;
  /** ISO; null enquanto está aberta. */
  concluidaEm: string | null;
}

export interface ChecklistEstrutura {
  itens: ItemEstrutura[];
  tarefas: TarefaEstrutura[];
  /**
   * Camisas pedidas nas inscrições ativas (não canceladas nem recusadas), por tamanho, para basear o pedido.
   * "Sem tamanho" conta atletas que não informaram.
   */
  camisetas: { tamanho: string; quantidade: number }[];
}

/** Sugestões para começar uma lista vazia (o organizador apaga o que não precisa). */
export const SUGESTOES_ESTRUTURA: { grupo: GrupoEstrutura; nome: string; unidade: string }[] = [
  { grupo: 'camisas', nome: 'Camisas dos atletas', unidade: 'unidades' },
  { grupo: 'camisas', nome: 'Camisas da equipe de apoio', unidade: 'unidades' },
  { grupo: 'tendas', nome: 'Toldos', unidade: 'unidades' },
  { grupo: 'tendas', nome: 'Mesas', unidade: 'unidades' },
  { grupo: 'tendas', nome: 'Cadeiras', unidade: 'unidades' },
  { grupo: 'esportivo', nome: 'Bolas', unidade: 'unidades' },
  { grupo: 'esportivo', nome: 'Medalhas', unidade: 'unidades' },
  { grupo: 'esportivo', nome: 'Troféus', unidade: 'unidades' },
  { grupo: 'som', nome: 'Caixa de som e microfone', unidade: 'kits' },
  { grupo: 'saude', nome: 'Ambulância ou posto de primeiros socorros', unidade: 'unidades' },
  { grupo: 'alimentacao', nome: 'Água mineral', unidade: 'garrafas' },
];
