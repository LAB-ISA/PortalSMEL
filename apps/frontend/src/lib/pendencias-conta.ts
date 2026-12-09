import type { InscricaoDetalhe, InscricaoResumo } from "@festival-de-verao/shared-types";
import { formatarPrazo, proximoPasso } from "./inscricao";

/** Uma pendência no topo da Minha conta: o que falta, até quando e o botão que resolve. */
export interface PendenciaConta {
  texto: string;
  /** "vence hoje", "vence amanhã", "faltam N dias" ou "prazo vencido". */
  prazo?: string;
  acao: "Enviar agora" | "Confirmar vaga" | "Ver inscrição";
  href: string;
  /** Vence hoje ou amanhã. */
  urgente: boolean;
}

const DIA = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });
const diaDeBrasilia = (d: Date) => Date.parse(`${DIA.format(d)}T00:00:00Z`);

/** Quanto falta para o prazo, em dias do calendário de Brasília. */
export function quantoFalta(iso: string, agora: Date): string {
  const prazo = new Date(iso);
  if (prazo.getTime() <= agora.getTime()) return "prazo vencido";
  const dias = Math.round((diaDeBrasilia(prazo) - diaDeBrasilia(agora)) / 86_400_000);
  if (dias <= 0) return "vence hoje";
  if (dias === 1) return "vence amanhã";
  return `faltam ${dias} dias`;
}

const URGENTES = new Set(["prazo vencido", "vence hoje", "vence amanhã"]);

/**
 * Pendências das inscrições, da mais apertada para a mais folgada. Para quem está em "pendente_documentos", diz qual
 * documento falta (precisa do detalhe, que traz os documentos); convocação da fila pede a confirmação; os outros
 * passos urgentes (equipe, autorização) levam à inscrição.
 */
export function pendenciasDaConta(inscricoes: InscricaoResumo[], detalhes: InscricaoDetalhe[], agora = new Date()): PendenciaConta[] {
  const porId = new Map(detalhes.map((d) => [d.id, d]));
  const lista: (PendenciaConta & { vence?: string })[] = [];
  for (const i of inscricoes) {
    const onde = `${i.modalidade}, ${i.categoria}`;
    const href = `/minha-conta/inscricoes/${i.id}`;
    const comPrazo = (iso: string | undefined) => (iso ? { prazo: quantoFalta(iso, agora), vence: iso, urgente: URGENTES.has(quantoFalta(iso, agora)) } : { urgente: false });

    if (i.filaConfirmarAte) {
      if (!i.souResponsavel) continue;
      lista.push({
        texto: `Abriu uma vaga no ${onde} (${i.protocolo}): confirme até ${formatarPrazo(i.filaConfirmarAte)}`,
        acao: "Confirmar vaga",
        href,
        ...comPrazo(i.filaConfirmarAte),
      });
      continue;
    }

    const detalhe = porId.get(i.id);
    if (i.status === "pendente_documentos" && detalhe) {
      const ate = i.prazoEm ? ` até ${formatarPrazo(i.prazoEm)}` : "";
      for (const g of detalhe.integrantes.filter((x) => x.podeEnviar)) {
        const de = g.responsavel ? "" : ` de ${g.nome.split(" ")[0]}`;
        for (const d of g.documentos) {
          if (d.status !== "pendente" && d.status !== "recusado") continue;
          lista.push({
            texto:
              d.status === "recusado"
                ? `O documento ${d.tipo}${de} foi recusado na inscrição ${i.protocolo} (${onde}): envie de novo${ate}`
                : `Falta enviar o documento ${d.tipo}${de} da inscrição ${i.protocolo} (${onde})${ate}`,
            acao: "Enviar agora",
            href: `${href}#titulo-equipe`,
            ...comPrazo(i.prazoEm),
          });
        }
      }
      continue;
    }

    const passo = proximoPasso(i);
    if (passo.urgente) {
      lista.push({ texto: `${onde} (${i.protocolo}): ${passo.titulo.charAt(0).toLowerCase()}${passo.titulo.slice(1)}`, acao: "Ver inscrição", href, ...comPrazo(i.prazoEm) });
    }
  }
  return lista
    .map((p, ordem) => ({ p, ordem }))
    .sort((a, b) => (a.p.vence ?? "9999").localeCompare(b.p.vence ?? "9999") || a.ordem - b.ordem)
    .map(({ p }) => {
      const { vence, ...pendencia } = p;
      void vence;
      return pendencia;
    });
}
