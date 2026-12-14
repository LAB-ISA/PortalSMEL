import {
  CORES_ONDA,
  ICONES_CONTEUDO,
  PICTOGRAMAS,
  type CorOnda,
  type IconeConteudo,
  type IdPictograma,
} from "@festival-de-verao/shared-types";

/** Aparência da modalidade escolhida no painel: cor da onda, ícone esportivo (pictograma) ou, sem ele, ícone de traço. */
export interface AparenciaModalidade {
  cor: CorOnda;
  icone: IconeConteudo;
  pictograma: IdPictograma | null;
}

export const ROTULO_COR: Record<CorOnda, string> = {
  turquesa: "Turquesa",
  amarelo: "Amarelo",
  laranja: "Laranja",
  magenta: "Magenta",
  roxo: "Roxo",
  ciano: "Ciano",
};

const dentro = <T extends string>(lista: readonly T[], v: string): v is T => (lista as readonly string[]).includes(v);

/** Valores do formulário (pictograma vazio = nenhum); null quando algum não é das listas do portal. */
export function lerAparencia(v: { cor: string; icone: string; pictograma: string }): AparenciaModalidade | null {
  if (!dentro(CORES_ONDA, v.cor) || !dentro(ICONES_CONTEUDO, v.icone)) return null;
  if (v.pictograma && !dentro(PICTOGRAMAS, v.pictograma)) return null;
  return { cor: v.cor, icone: v.icone, pictograma: v.pictograma ? (v.pictograma as IdPictograma) : null };
}
