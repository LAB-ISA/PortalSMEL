import type { ResumoPendenciasEvento } from "@festival-de-verao/shared-types";
import { baseEvento } from "./admin";

/** Uma linha de "O que fazer hoje" na entrada do painel. */
export interface TarefaDoDia {
  texto: string;
  evento: string;
  href: string;
  /** Some vaga se ninguém agir hoje (prazo ou convocação vencendo). */
  urgente: boolean;
}

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/**
 * Tarefas do dia a partir das pendências de cada evento: primeiro o que vence em 24 h (convocações da fila e prazos),
 * depois documentos para analisar e, por fim, categorias quase lotadas. Evento que o painel não lista fica de fora.
 */
export function tarefasDoDia(pendencias: ResumoPendenciasEvento[], eventos: { slug: string; nome: string }[]): TarefaDoDia[] {
  const nomes = new Map(eventos.map((e) => [e.slug, e.nome]));
  const urgentes: TarefaDoDia[] = [];
  const documentos: TarefaDoDia[] = [];
  const categorias: TarefaDoDia[] = [];
  for (const p of pendencias) {
    const evento = nomes.get(p.eventoSlug);
    if (!evento) continue;
    const base = baseEvento(p.eventoSlug);
    if (p.filaVencendo) {
      urgentes.push({
        texto: `${contar(p.filaVencendo, "convocação da fila vence", "convocações da fila vencem")} nas próximas 24 h`,
        evento,
        href: `${base}/lista-de-espera`,
        urgente: true,
      });
    }
    if (p.prazosVencendo) {
      urgentes.push({
        texto: `${contar(p.prazosVencendo, "inscrição vence", "inscrições vencem")} nas próximas 24 h`,
        evento,
        href: `${base}/inscricoes`,
        urgente: true,
      });
    }
    if (p.documentosPendentes) {
      documentos.push({
        texto: `${contar(p.documentosPendentes, "documento", "documentos")} esperando análise`,
        evento,
        href: `${base}/inscricoes?filtro=analise`,
        urgente: false,
      });
    }
    for (const c of p.categoriasQuaseLotadas) {
      const restam = c.vagas - c.ocupadas;
      categorias.push({
        texto: `${c.modalidade} · ${c.categoria} quase lotada: ${restam === 1 ? "resta" : "restam"} ${restam} de ${c.vagas} vagas`,
        evento,
        href: `${base}/modalidades/${c.modalidadeSlug}/categorias`,
        urgente: false,
      });
    }
  }
  return [...urgentes, ...documentos, ...categorias];
}
