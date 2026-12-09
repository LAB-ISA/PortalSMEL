import { describe, expect, it } from "vitest";
import { acaoDoAtalho, aposSair, areasDosDocumentos, filtrarDocumentos, vizinho } from "./mesa-documentos";

const doc = (id: string, status: "EM_ANALISE" | "APROVADO" | "RECUSADO", areas: string[]) => ({ id, status, areas });

describe("acaoDoAtalho", () => {
  it("liga as letras às ações, sem diferenciar maiúscula", () => {
    expect(acaoDoAtalho({ key: "a" })).toBe("aprovar");
    expect(acaoDoAtalho({ key: "A" })).toBe("aprovar");
    expect(acaoDoAtalho({ key: "r" })).toBe("recusar");
    expect(acaoDoAtalho({ key: "j" })).toBe("proximo");
    expect(acaoDoAtalho({ key: "k" })).toBe("anterior");
    expect(acaoDoAtalho({ key: "Escape" })).toBe("cancelar");
    expect(acaoDoAtalho({ key: "x" })).toBeNull();
  });

  it("ignora a tecla com Ctrl, Cmd ou Alt (não rouba atalhos do navegador)", () => {
    expect(acaoDoAtalho({ key: "a", ctrlKey: true })).toBeNull();
    expect(acaoDoAtalho({ key: "r", metaKey: true })).toBeNull();
    expect(acaoDoAtalho({ key: "j", altKey: true })).toBeNull();
  });

  it("dentro de um campo de texto só o Esc vale", () => {
    expect(acaoDoAtalho({ key: "a", alvo: "INPUT" })).toBeNull();
    expect(acaoDoAtalho({ key: "r", alvo: "SELECT" })).toBeNull();
    expect(acaoDoAtalho({ key: "j", alvo: "TEXTAREA" })).toBeNull();
    expect(acaoDoAtalho({ key: "a", editavel: true })).toBeNull();
    expect(acaoDoAtalho({ key: "Escape", alvo: "INPUT" })).toBe("cancelar");
  });
});

describe("areasDosDocumentos", () => {
  it("junta as áreas sem repetir, em ordem alfabética", () => {
    const docs = [doc("1", "EM_ANALISE", ["Vôlei", "Surf"]), doc("2", "APROVADO", ["Surf", "Atletismo"]), doc("3", "EM_ANALISE", [])];
    expect(areasDosDocumentos(docs)).toEqual(["Atletismo", "Surf", "Vôlei"]);
  });
});

describe("filtrarDocumentos", () => {
  const docs = [doc("1", "EM_ANALISE", ["Surf"]), doc("2", "EM_ANALISE", ["Vôlei"]), doc("3", "APROVADO", ["Surf"])];

  it("filtra pela situação e, se houver, pela área", () => {
    expect(filtrarDocumentos(docs, "EM_ANALISE", null).map((d) => d.id)).toEqual(["1", "2"]);
    expect(filtrarDocumentos(docs, "EM_ANALISE", "Surf").map((d) => d.id)).toEqual(["1"]);
    expect(filtrarDocumentos(docs, "APROVADO", "Vôlei")).toEqual([]);
  });
});

describe("vizinho", () => {
  const ids = ["a", "b", "c"];

  it("anda para frente e para trás e para nas pontas", () => {
    expect(vizinho(ids, "a", 1)).toBe("b");
    expect(vizinho(ids, "b", -1)).toBe("a");
    expect(vizinho(ids, "c", 1)).toBe("c");
    expect(vizinho(ids, "a", -1)).toBe("a");
  });

  it("sem seleção (ou seleção fora da lista) vai para o primeiro", () => {
    expect(vizinho(ids, null, 1)).toBe("a");
    expect(vizinho(ids, "z", -1)).toBe("a");
    expect(vizinho([], null, 1)).toBeNull();
  });
});

describe("aposSair", () => {
  it("depois de decidir, vai para o seguinte; no último, volta para o anterior", () => {
    expect(aposSair(["a", "b", "c"], "b")).toBe("c");
    expect(aposSair(["a", "b", "c"], "c")).toBe("b");
    expect(aposSair(["a"], "a")).toBeNull();
    expect(aposSair(["a", "b"], "z")).toBe("a");
  });
});
