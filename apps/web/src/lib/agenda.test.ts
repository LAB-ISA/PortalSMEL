import { describe, expect, it } from "vitest";
import { dobrarLinha, gerarIcs, gerarIcsVarias, linkGoogleAgenda, type ProvaAgenda } from "./agenda";

const comHora: ProvaAgenda = {
  id: "mod-1",
  titulo: "Surf · Festival de Verão 2027",
  dataISO: "2027-01-18",
  horario: "08:30h às 16h",
  local: "Praia de Itaúna",
  descricao: "Leve documento com foto; prova, regulamento",
  url: "https://esporte.saquarema.rj.gov.br/eventos/festival-de-verao-2027/surf",
};

describe("gerarIcs", () => {
  it("com hora: começa no horário de Saquarema (UTC−3) e dura 4 horas", () => {
    const ics = gerarIcs(comHora, new Date("2027-01-01T10:00:00Z"));
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("DTSTART:20270118T113000Z\r\n");
    expect(ics).toContain("DTEND:20270118T153000Z\r\n");
    expect(ics).toContain("DTSTAMP:20270101T100000Z\r\n");
    expect(ics).toContain("UID:mod-1@esporte.saquarema.rj.gov.br\r\n");
    expect(ics).toContain("LOCATION:Praia de Itaúna\\, Saquarema - RJ\r\n");
    // Vírgula e ponto e vírgula escapados, como pede o formato.
    expect(ics).toContain("Leve documento com foto\\; prova\\, regulamento");
    expect(ics.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
  });

  it("sem hora reconhecível vira evento de dia inteiro", () => {
    const ics = gerarIcs({ ...comHora, horario: "A definir" }, new Date("2027-01-01T10:00:00Z"));
    expect(ics).toContain("DTSTART;VALUE=DATE:20270118\r\n");
    expect(ics).toContain("DTEND;VALUE=DATE:20270119\r\n");
  });
});

describe("linkGoogleAgenda", () => {
  it("monta o link de novo evento com datas, local e descrição", () => {
    const url = new URL(linkGoogleAgenda(comHora));
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("text")).toBe("Surf · Festival de Verão 2027");
    expect(url.searchParams.get("dates")).toBe("20270118T113000Z/20270118T153000Z");
    expect(url.searchParams.get("location")).toBe("Praia de Itaúna, Saquarema - RJ");
    expect(url.searchParams.get("details")).toContain(comHora.url);
  });

  it("dia inteiro usa só as datas", () => {
    const url = new URL(linkGoogleAgenda({ ...comHora, horario: "" }));
    expect(url.searchParams.get("dates")).toBe("20270118/20270119");
  });
});

describe("evento inteiro e formato do arquivo", () => {
  const agora = new Date("2027-01-01T10:00:00Z");

  it("um VEVENT por prova, cada um com o seu UID", () => {
    const ics = gerarIcsVarias([comHora, { ...comHora, id: "mod-2", dataISO: "2027-01-25", horario: "" }], agora);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain("UID:mod-1@esporte.saquarema.rj.gov.br\r\n");
    expect(ics).toContain("UID:mod-2@esporte.saquarema.rj.gov.br\r\n");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270125\r\n");
  });

  it("nenhuma linha passa de 75 bytes, e desdobrar devolve o texto original", () => {
    const longa = { ...comHora, descricao: "Concentração na areia às 7h; leve protetor solar, água, boné e o documento com foto. ".repeat(3) };
    const ics = gerarIcsVarias([longa], agora);
    for (const linha of ics.split("\r\n")) expect(new TextEncoder().encode(linha).length).toBeLessThanOrEqual(75);
    const desdobrado = ics.replace(/\r\n /g, "");
    expect(desdobrado).toContain("Concentração na areia às 7h\\; leve protetor solar\\, água");
  });

  it("dobrar não parte letra acentuada", () => {
    const linha = "DESCRIPTION:" + "ã".repeat(60);
    for (const parte of dobrarLinha(linha).split("\r\n")) {
      expect(new TextEncoder().encode(parte).length).toBeLessThanOrEqual(75);
      expect(parte).not.toContain("\uFFFD");
    }
    expect(dobrarLinha(linha).replace(/\r\n /g, "")).toBe(linha);
  });
});
