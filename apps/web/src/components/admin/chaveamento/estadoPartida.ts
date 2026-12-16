import type { EstadoPartida } from "@festival-de-verao/shared-types";

/** Cor do selo de cada estado da partida no painel. */
export const CLASSE_ESTADO_PARTIDA: Record<EstadoPartida, string> = {
  programada: "bg-nevoa text-tinta-2",
  em_andamento: "bg-verde-claro text-verde-escuro",
  pausada: "bg-amarelo-claro text-amarelo-profundo",
  finalizada: "bg-azul-claro text-azul-escuro",
  em_revisao: "bg-laranja-claro text-laranja-profundo",
};
