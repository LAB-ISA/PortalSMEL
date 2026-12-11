import { describe, expect, it } from "vitest";
import { dataRelativa } from "./notificacoes";

// 10/01/2027, 09h em Brasília.
const agora = new Date("2027-01-10T12:00:00Z");

describe("dataRelativa", () => {
  it("fala como gente: agora, minutos, hoje, ontem, dias e a data", () => {
    expect(dataRelativa("2027-01-10T11:59:40Z", agora)).toBe("agora");
    expect(dataRelativa("2027-01-10T11:35:00Z", agora)).toBe("há 25 min");
    expect(dataRelativa("2027-01-10T03:00:00Z", agora)).toBe("hoje"); // meia-noite em Brasília
    expect(dataRelativa("2027-01-10T02:59:00Z", agora)).toBe("ontem"); // 09/01, 23h59 em Brasília
    expect(dataRelativa("2027-01-06T12:00:00Z", agora)).toBe("há 4 dias");
    expect(dataRelativa("2026-12-20T12:00:00Z", agora)).toBe("20/12");
  });
});
