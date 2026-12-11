import type { Notificacao, TipoNotificacao } from "@festival-de-verao/shared-types";
import type { NomeIcone } from "./tipos";

/** Notificação pronta para a tela: com a data já escrita ("há 5 min", "ontem"). */
export type NotificacaoNaTela = Notificacao & { quando: string };

export const ICONE_NOTIFICACAO: Record<TipoNotificacao, NomeIcone> = {
  prova: "calendario",
  documentos: "documento",
  vaga: "fila",
  inscricao: "cracha",
  equipe: "pessoas",
  documento_aprovado: "check",
  documento_recusado: "alerta",
  aviso: "email",
};

const DIA = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });
const DIA_MES = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
const diaDeBrasilia = (d: Date) => Date.parse(`${DIA.format(d)}T00:00:00Z`);

/** Quando aconteceu, como se fala: "agora", "há 5 min", "hoje", "ontem", "há 3 dias" ou a data (10/01). */
export function dataRelativa(iso: string, agora: Date): string {
  const d = new Date(iso);
  const minutos = Math.floor((agora.getTime() - d.getTime()) / 60_000);
  const dias = Math.round((diaDeBrasilia(agora) - diaDeBrasilia(d)) / 86_400_000);
  if (dias <= 0) {
    if (minutos < 1) return "agora";
    if (minutos < 60) return `há ${minutos} min`;
    return "hoje";
  }
  if (dias === 1) return "ontem";
  if (dias < 7) return `há ${dias} dias`;
  return DIA_MES.format(d);
}

export function paraTela(itens: Notificacao[], agora = new Date()): NotificacaoNaTela[] {
  return itens.map((n) => ({ ...n, quando: dataRelativa(n.data, agora) }));
}
