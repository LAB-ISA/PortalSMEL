/** Regras do carrossel de eventos do mês no Calendário (o componente só desenha). */

export const TEMPO_CARROSSEL_MS = 30_000;

/** Nenhum evento: nada. Um: faixa parada, sem controles. Dois ou mais: carrossel. */
export function modoCarrossel(total: number): "nada" | "estatico" | "carrossel" {
  return total === 0 ? "nada" : total === 1 ? "estatico" : "carrossel";
}

export interface CondicoesCarrossel {
  total: number;
  menosMovimento: boolean;
  pausadoPeloUsuario: boolean;
  mouseDentro: boolean;
  focoDentro: boolean;
  abaEscondida: boolean;
}

/** Roda sozinho só com dois ou mais eventos, sem "reduzir movimento", sem pausa e sem mouse, foco ou aba escondida. */
export function podeRodar(c: CondicoesCarrossel) {
  return modoCarrossel(c.total) === "carrossel" && !c.menosMovimento && !c.pausadoPeloUsuario && !c.mouseDentro && !c.focoDentro && !c.abaEscondida;
}

/** Agenda a próxima troca; devolve como cancelar. Cada troca recomeça os 30 segundos. */
export function agendarAvanco(c: CondicoesCarrossel, avancar: () => void, tempo = TEMPO_CARROSSEL_MS) {
  if (!podeRodar(c)) return () => {};
  const id = setTimeout(avancar, tempo);
  return () => clearTimeout(id);
}
