import { describe, expect, it } from "vitest";
import { atrasoDaTentativa, MAX_TENTATIVAS } from "./contagem-abertura";

describe("atrasoDaTentativa", () => {
  const abre = "2026-12-20T12:00:00.000Z";
  const t = (iso: string) => new Date(iso).getTime();

  it("primeira tentativa: 1 s depois da abertura mais uma folga sorteada de até 3 s", () => {
    expect(atrasoDaTentativa(abre, t("2026-12-20T11:00:00.000Z"), 0, 0)).toBe(3_601_000);
    expect(atrasoDaTentativa(abre, t("2026-12-20T11:00:00.000Z"), 0, 0.5)).toBe(3_602_500);
  });

  it("falta mais de 24 horas: não agenda", () => {
    expect(atrasoDaTentativa(abre, t("2026-12-19T11:00:00.000Z"), 0, 0)).toBeNull();
  });

  it("relógio do aparelho adiantado: a página ainda está fechada depois da hora, tenta de novo a cada 4 s", () => {
    expect(atrasoDaTentativa(abre, t("2026-12-20T12:00:05.000Z"), 0, 0)).toBe(1_000);
    expect(atrasoDaTentativa(abre, t("2026-12-20T12:00:05.000Z"), 1, 0.9)).toBe(4_000);
  });

  it("para depois de várias tentativas", () => {
    expect(atrasoDaTentativa(abre, t("2026-12-20T12:01:00.000Z"), MAX_TENTATIVAS, 0)).toBeNull();
  });
});
