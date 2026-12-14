import { describe, expect, test } from "vitest";
import { SLUG_FESTIVAL } from "@/lib/portal";
import { resumoDoDia, temaDoEvento, textoDoDia } from "@/lib/temaEvento";

const doFestival = { eventoSlug: SLUG_FESTIVAL };
const outro = { eventoSlug: "corrida-de-rua" };

describe("tema do evento no calendário", () => {
  test("o Festival de Verão tem tema próprio; os outros eventos ficam no tema do portal", () => {
    expect(temaDoEvento(SLUG_FESTIVAL)).toBe("festival");
    expect(temaDoEvento("corrida-de-rua")).toBe("portal");
  });

  test("o dia fica no tema do Festival se tiver pelo menos uma prova dele", () => {
    expect(resumoDoDia([doFestival, outro, doFestival])).toEqual({ festival: 2, outros: 1, tema: "festival" });
    expect(resumoDoDia([outro])).toEqual({ festival: 0, outros: 1, tema: "portal" });
    expect(resumoDoDia([])).toEqual({ festival: 0, outros: 0, tema: "portal" });
  });

  test("texto do dia para leitores de tela", () => {
    expect(textoDoDia("2027-01-12", [doFestival, doFestival])).toBe("12 de janeiro, 2 provas do Festival de Verão");
    expect(textoDoDia("2027-02-03", [doFestival, outro])).toBe("3 de fevereiro, 1 prova do Festival de Verão e 1 prova de outro evento");
    expect(textoDoDia("2027-03-14", [outro, outro])).toBe("14 de março, 2 provas de outros eventos");
    expect(textoDoDia("2027-03-15", [])).toBe("15 de março, sem provas");
  });
});
