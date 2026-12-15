import { inscricaoAbertaAgora } from "@festival-de-verao/shared-types";
import type { Categoria, Evento, Modalidade, SituacaoModalidade } from "./tipos";

/**
 * O conteúdo público fica em cache por alguns minutos; a situação da inscrição (aberta, em breve, encerrada) é
 * recalculada aqui, no pedido, a partir das datas, para o site não dizer "Em breve" depois que a inscrição abriu.
 * A regra da janela é a mesma da API (`inscricaoAbertaAgora`, do shared-types); a API continua decidindo.
 */

export function categoriaAbertaAgora(c: Categoria, agora: Date): boolean {
  return inscricaoAbertaAgora(c, agora);
}

export function situacaoDaModalidadeAgora(m: Modalidade, agora: Date): SituacaoModalidade {
  if (m.categorias.some((c) => categoriaAbertaAgora(c, agora))) return "aberta";
  if (m.situacao === "encerrada") return "encerrada";
  const todasFecharam =
    m.categorias.length > 0 && m.categorias.every((c) => c.fechaEm !== null && new Date(c.fechaEm).getTime() < agora.getTime());
  return todasFecharam ? "encerrada" : "em_breve";
}

export function modalidadeNoMomento(m: Modalidade, agora: Date): Modalidade {
  return { ...m, situacao: situacaoDaModalidadeAgora(m, agora) };
}

export function eventoNoMomento(e: Evento, agora: Date): Evento {
  const modalidades = e.modalidades.map((m) => modalidadeNoMomento(m, agora));
  if (e.situacao === "encerrado") return { ...e, modalidades };
  return { ...e, modalidades, situacao: modalidades.some((m) => m.situacao === "aberta") ? "aberto" : "em_breve" };
}

/** A próxima abertura (a mais cedo ainda no futuro) entre as categorias que não foram fechadas à mão. */
export function proximaAbertura(categorias: Categoria[], agora: Date): string | null {
  const futuras = categorias
    .filter((c) => c.inscricoesAbertas && c.abreEm !== null && new Date(c.abreEm).getTime() > agora.getTime())
    .map((c) => c.abreEm as string)
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
  return futuras[0] ?? null;
}

const PARTES_BRASILIA = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h23",
});

/** "Abre em 20/12 às 9h" (ou "às 9h30"), sempre no horário de Brasília. */
export function textoAbertura(iso: string): string {
  const p = Object.fromEntries(PARTES_BRASILIA.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  const hora = Number(p.hour);
  const minutos = p.minute === "00" ? "" : p.minute;
  return `Abre em ${p.day}/${p.month} às ${hora}h${minutos}`;
}

export type AvisoInscricoes = { tipo: "aberto" } | { tipo: "abre"; texto: string } | { tipo: "em_breve" } | { tipo: "encerrado" };

/** O que o topo do evento anuncia sobre as inscrições (a capa do Festival não pode dizer "abertas" antes da hora). */
export function avisoDeInscricoes(e: Evento, agora: Date): AvisoInscricoes {
  if (e.situacao === "aberto") return { tipo: "aberto" };
  if (e.situacao === "encerrado") return { tipo: "encerrado" };
  const abreEm = proximaAbertura(e.modalidades.flatMap((m) => m.categorias), agora);
  return abreEm ? { tipo: "abre", texto: textoAbertura(abreEm) } : { tipo: "em_breve" };
}
