import { describe, expect, test } from "vitest";
import { contagemDoEvento, diasEntre, hojeEmSaquarema, proximaDepoisDeHoje } from "@/lib/contagem";

const festival = ["2027-01-10", "2027-01-17", "2027-01-18", "2027-02-01"];

describe("contagem do evento", () => {
  test("antes de começar", () => {
    expect(contagemDoEvento(festival, "2026-12-14")).toBe("Faltam 27 dias");
    expect(contagemDoEvento(festival, "2027-01-09")).toBe("Começa amanhã");
  });

  test("no dia e entre as provas", () => {
    expect(contagemDoEvento(festival, "2027-01-10")).toBe("Hoje tem prova");
    expect(contagemDoEvento(festival, "2027-01-11")).toBe("Em andamento · próxima prova em 6 dias");
    expect(contagemDoEvento(festival, "2027-01-16")).toBe("Em andamento · próxima prova amanhã");
    expect(contagemDoEvento(festival, "2027-02-01")).toBe("Hoje tem prova");
  });

  test("depois do fim, ou sem datas, não mostra nada", () => {
    expect(contagemDoEvento(festival, "2027-02-02")).toBeNull();
    expect(contagemDoEvento([], "2027-01-01")).toBeNull();
  });

  test("datas fora de ordem e repetidas", () => {
    expect(contagemDoEvento(["2027-01-18", "2027-01-10", "2027-01-10"], "2027-01-08")).toBe("Faltam 2 dias");
  });

  test("próxima prova no quadro de hoje", () => {
    expect(proximaDepoisDeHoje(festival, "2027-01-17")).toBe("Próxima prova amanhã");
    expect(proximaDepoisDeHoje(festival, "2027-01-18")).toBe("Próxima prova em 14 dias");
    expect(proximaDepoisDeHoje(festival, "2027-02-01")).toBe("Última prova do evento");
  });
});

describe("datas em Saquarema", () => {
  test("dias entre datas atravessando mês e ano", () => {
    expect(diasEntre("2026-12-31", "2027-01-01")).toBe(1);
    expect(diasEntre("2027-02-28", "2027-03-01")).toBe(1);
  });

  test("hoje usa o fuso de Saquarema, não o UTC", () => {
    // 02:30 UTC do dia 15 ainda é dia 14 em Saquarema (UTC−3).
    expect(hojeEmSaquarema(new Date("2026-12-15T02:30:00Z"))).toBe("2026-12-14");
    expect(hojeEmSaquarema(new Date("2026-12-15T03:30:00Z"))).toBe("2026-12-15");
  });
});
