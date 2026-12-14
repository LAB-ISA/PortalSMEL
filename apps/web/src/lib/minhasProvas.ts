import type { InscricaoResumo, StatusInscricao } from "@festival-de-verao/shared-types";
import type { ItemAgenda } from "@/lib/portal";

/** Inscrição da pessoa (ou de dependente dela) numa prova do calendário, com a situação em texto curto. */
export interface MinhaInscricaoNaProva {
  id: string;
  status: StatusInscricao;
  situacao: string;
  href: string;
}

/** Recusada e cancelada não contam: a pessoa não está mais na prova. */
const situacoes: Partial<Record<StatusInscricao, string>> = {
  confirmada: "confirmada",
  em_analise: "em análise",
  pendente_documentos: "falta documento",
  aguardando_equipe: "aguardando a equipe",
  aguardando_autorizacao: "aguardando autorização",
  lista_espera: "lista de espera",
};

/** Ordem para mostrar a mais firme primeiro quando há mais de uma inscrição na mesma prova. */
const ordem: StatusInscricao[] = ["confirmada", "em_analise", "pendente_documentos", "aguardando_autorizacao", "aguardando_equipe", "lista_espera"];

export const chaveProva = (eventoSlug: string, modalidadeSlug: string) => `${eventoSlug}/${modalidadeSlug}`;

/** Inscrições ativas por prova (evento + modalidade). */
export function minhasPorProva(inscricoes: Pick<InscricaoResumo, "id" | "status" | "eventoSlug" | "modalidadeSlug">[]) {
  const mapa = new Map<string, MinhaInscricaoNaProva>();
  for (const i of [...inscricoes].sort((a, b) => ordem.indexOf(a.status) - ordem.indexOf(b.status))) {
    const situacao = situacoes[i.status];
    const chave = chaveProva(i.eventoSlug, i.modalidadeSlug);
    if (!situacao || mapa.has(chave)) continue;
    mapa.set(chave, { id: i.id, status: i.status, situacao, href: `/minha-conta/inscricoes/${i.id}` });
  }
  return mapa;
}

export const inscricaoDaProva = (mapa: Map<string, MinhaInscricaoNaProva>, item: Pick<ItemAgenda, "eventoSlug" | "modalidadeSlug">) =>
  mapa.get(chaveProva(item.eventoSlug, item.modalidadeSlug));

/** "Só as minhas": deixa só as provas em que a pessoa tem inscrição ativa. */
export function soAsMinhas<T extends Pick<ItemAgenda, "eventoSlug" | "modalidadeSlug">>(itens: T[], mapa: Map<string, MinhaInscricaoNaProva>) {
  return itens.filter((i) => inscricaoDaProva(mapa, i));
}
