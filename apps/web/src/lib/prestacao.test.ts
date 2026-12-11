import { describe, expect, test } from "vitest";
import { pct, taxaPresenca, variacao } from "./prestacao";

describe("prestação de contas", () => {
  test("porcentagem arredondada e sem base", () => {
    expect(pct(1, 3)).toBe("33%");
    expect(pct(0, 0)).toBe("—");
  });

  test("presença só conta quem teve check-in registrado", () => {
    expect(taxaPresenca({ presentes: 8, faltas: 2 })).toBe("80%");
    expect(taxaPresenca({ presentes: 0, faltas: 0 })).toBe("—");
  });

  test("variação entre edições", () => {
    expect(variacao(125, 100)).toBe("+25%");
    expect(variacao(90, 100)).toBe("−10%");
    expect(variacao(100, 100)).toBe("igual");
    expect(variacao(5, 0)).toBe("novo");
    expect(variacao(5, undefined)).toBeNull();
  });
});
