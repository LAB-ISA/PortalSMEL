import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { agendarAvanco, modoCarrossel, podeRodar, TEMPO_CARROSSEL_MS, trocarSlide, type CondicoesCarrossel } from "@/lib/carrossel";

const base: CondicoesCarrossel = { total: 3, menosMovimento: false, interagiu: false, mouseDentro: false, focoDentro: false, abaEscondida: false };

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
    ["a pessoa já trocou de slide", { interagiu: true }],
    ["reduzir movimento", { menosMovimento: true }],
    ["um evento só", { total: 1 }],
  ])("não roda sozinho com %s", (_, mudanca) => {
    const avancar = vi.fn();
    agendarAvanco({ ...base, ...mudanca }, avancar);
    vi.advanceTimersByTime(TEMPO_CARROSSEL_MS * 3);
    expect(avancar).not.toHaveBeenCalled();
  });
});

describe("troca de slide", () => {
  test("a troca sozinha avança e volta ao primeiro, sem marcar interação", () => {
    expect(trocarSlide({ atual: 2, interagiu: false }, 3, { tipo: "auto" })).toEqual({ atual: 0, interagiu: false });
  });

  test("usar uma bolinha ou seta leva ao slide e para a troca automática", () => {
    const depois = trocarSlide({ atual: 0, interagiu: false }, 3, { tipo: "ir", para: 2 });
    expect(depois).toEqual({ atual: 2, interagiu: true });
    expect(podeRodar({ ...base, interagiu: depois.interagiu })).toBe(false);
    // Seta para a esquerda no primeiro vai para o último.
    expect(trocarSlide({ atual: 0, interagiu: false }, 3, { tipo: "ir", para: -1 }).atual).toBe(2);
  });

  test("depois da interação, 30 segundos passam e nada troca", () => {
    vi.useFakeTimers();
    const avancar = vi.fn();
    agendarAvanco({ ...base, interagiu: trocarSlide({ atual: 0, interagiu: false }, 3, { tipo: "ir", para: 1 }).interagiu }, avancar);
    vi.advanceTimersByTime(TEMPO_CARROSSEL_MS * 2);
    expect(avancar).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
