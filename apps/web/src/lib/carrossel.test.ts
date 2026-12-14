import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { agendarAvanco, modoCarrossel, TEMPO_CARROSSEL_MS, type CondicoesCarrossel } from "@/lib/carrossel";

const base: CondicoesCarrossel = { total: 3, menosMovimento: false, pausadoPeloUsuario: false, mouseDentro: false, focoDentro: false, abaEscondida: false };

describe("carrossel de eventos do mês", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  test("0 eventos: nada; 1: faixa parada; 2 ou mais: carrossel", () => {
    expect(modoCarrossel(0)).toBe("nada");
    expect(modoCarrossel(1)).toBe("estatico");
    expect(modoCarrossel(2)).toBe("carrossel");
    expect(modoCarrossel(5)).toBe("carrossel");
  });

  test("avança depois de 30 segundos, não antes", () => {
    const avancar = vi.fn();
    agendarAvanco(base, avancar);
    vi.advanceTimersByTime(TEMPO_CARROSSEL_MS - 1);
    expect(avancar).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(avancar).toHaveBeenCalledTimes(1);
  });

  test("cancelar (troca manual ou mudança de estado) recomeça a contagem", () => {
    const avancar = vi.fn();
    const cancelar = agendarAvanco(base, avancar);
    vi.advanceTimersByTime(20_000);
    cancelar();
    agendarAvanco(base, avancar);
    vi.advanceTimersByTime(20_000);
    expect(avancar).not.toHaveBeenCalled();
  });

  test.each([
    ["foco do teclado dentro", { focoDentro: true }],
    ["mouse em cima", { mouseDentro: true }],
    ["aba escondida", { abaEscondida: true }],
    ["pausado pelo botão", { pausadoPeloUsuario: true }],
    ["reduzir movimento", { menosMovimento: true }],
    ["um evento só", { total: 1 }],
  ])("não roda sozinho com %s", (_, mudanca) => {
    const avancar = vi.fn();
    agendarAvanco({ ...base, ...mudanca }, avancar);
    vi.advanceTimersByTime(TEMPO_CARROSSEL_MS * 3);
    expect(avancar).not.toHaveBeenCalled();
  });
});
