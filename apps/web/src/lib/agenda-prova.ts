import type { Evento, Modalidade } from "@festival-de-verao/shared-types";
import type { ProvaAgenda } from "./agenda";
import { hrefModalidade } from "./portal";

/** Dados de agenda de uma prova (modalidade de um evento). */
export function provaParaAgenda(evento: Pick<Evento, "nome" | "edicao">, m: Modalidade, origem: string): ProvaAgenda {
  return {
    id: m.id,
    titulo: `${m.nome} · ${evento.nome} ${evento.edicao}`.trim(),
    dataISO: m.dataISO,
    horario: m.horario,
    local: m.local,
    descricao: "Leve um documento com foto e o comprovante da inscrição.",
    url: `${origem}${hrefModalidade(m)}`,
  };
}
