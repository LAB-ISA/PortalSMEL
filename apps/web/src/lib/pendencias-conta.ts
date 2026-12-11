import type { InscricaoDetalhe, InscricaoResumo } from "@festival-de-verao/shared-types";
import { formatarPrazo, proximoPasso } from "./inscricao";

/** Um próximo passo no topo da Minha conta: o que fazer, em qual inscrição, até quando e o botão que resolve. */
export interface PendenciaConta {
  /** Curto: "Enviar 3 documentos", "Confirmar a vaga que abriu". */
  titulo: string;
  /** Modalidade e categoria (ou de onde vem a pendência). */
  onde: string;
  /** "até 16/12 às 15:26". */
  ate?: string;
  /** "vence hoje", "vence amanhã", "faltam N dias" ou "prazo vencido". */
  prazo?: string;
  acao: "Enviar documentos" | "Enviar de novo" | "Confirmar vaga" | "Ver inscrição";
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
 * Pendências das inscrições, da mais apertada para a mais folgada, uma por inscrição. Para quem está em
 * "pendente_documentos", junta os documentos que faltam numa linha só (precisa do detalhe, que traz os documentos);
 * convocação da fila pede a confirmação; os outros passos urgentes (equipe, autorização) levam à inscrição.
 */
export function pendenciasDaConta(inscricoes: InscricaoResumo[], detalhes: InscricaoDetalhe[], agora = new Date()): PendenciaConta[] {
  const porId = new Map(detalhes.map((d) => [d.id, d]));
  const lista: (PendenciaConta & { vence?: string })[] = [];
  for (const i of inscricoes) {
    const onde = `${i.modalidade}, ${i.categoria}`;
    const href = `/minha-conta/inscricoes/${i.id}`;
    const comPrazo = (iso: string | undefined) =>
      iso ? { ate: `até ${formatarPrazo(iso)}`, prazo: quantoFalta(iso, agora), vence: iso, urgente: URGENTES.has(quantoFalta(iso, agora)) } : { urgente: false };

    if (i.filaConfirmarAte) {
      if (!i.souResponsavel) continue;
      lista.push({ titulo: "Confirmar a vaga que abriu", onde, acao: "Confirmar vaga", href, ...comPrazo(i.filaConfirmarAte) });
      continue;
    }

    const detalhe = porId.get(i.id);
    if (i.status === "pendente_documentos" && detalhe) {
      const faltam = detalhe.integrantes
        .filter((g) => g.podeEnviar)
        .flatMap((g) =>
          g.documentos
            .filter((d) => d.status === "pendente" || d.status === "recusado")
            .map((d) => ({ nome: `${d.tipo}${g.responsavel ? "" : ` de ${g.nome.split(" ")[0]}`}`, recusado: d.status === "recusado" })),
        );
      if (faltam.length === 0) continue;
      const recusados = faltam.filter((d) => d.recusado).length;
      const titulo =
        faltam.length === 1
          ? recusados
            ? `Enviar de novo: ${faltam[0].nome}`
            : `Enviar ${faltam[0].nome}`
          : `Enviar ${faltam.length} documentos${recusados ? ` (${recusados} ${recusados === 1 ? "recusado" : "recusados"})` : ""}`;
      lista.push({ titulo, onde, acao: "Enviar documentos", href: `${href}#titulo-equipe`, ...comPrazo(i.prazoEm) });
      continue;
    }

    const passo = proximoPasso(i);
    if (passo.urgente) lista.push({ titulo: passo.titulo, onde, acao: "Ver inscrição", href, ...comPrazo(i.prazoEm) });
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
