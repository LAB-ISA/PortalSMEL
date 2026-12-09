import { describe, expect, test } from "vitest";
import { acaoDoAtalho, LEGENDA_ATALHOS, MOTIVOS_RECUSA, vizinho, type ContextoAtalho } from "./atalhos-documentos";

const base: ContextoAtalho = { recusando: false, temSelecionado: true, podeAvaliar: true, salvando: false, totalMotivos: 5 };

describe("motivos de recusa", () => {
  test("incluem os do plano de melhorias e a legenda dos números acompanha a lista", () => {
    expect(MOTIVOS_RECUSA).toContain("Não é o documento pedido");
    expect(MOTIVOS_RECUSA).toContain("Fora da validade");
    const numeros = LEGENDA_ATALHOS.find((a) => a.acao === "escolher o motivo da recusa");
    expect(numeros?.teclas).toEqual(["1", "…", String(MOTIVOS_RECUSA.length)]);
  });
});

describe("acaoDoAtalho", () => {
  test("A aprova, R abre a recusa, J/K e setas andam, O abre o arquivo (maiúscula ou minúscula)", () => {
    expect(acaoDoAtalho({ key: "a" }, base)).toEqual({ tipo: "aprovar" });
    expect(acaoDoAtalho({ key: "A" }, base)).toEqual({ tipo: "aprovar" });
    expect(acaoDoAtalho({ key: "r" }, base)).toEqual({ tipo: "recusar" });
    expect(acaoDoAtalho({ key: "j" }, base)).toEqual({ tipo: "proximo" });
    expect(acaoDoAtalho({ key: "ArrowDown" }, base)).toEqual({ tipo: "proximo" });
    expect(acaoDoAtalho({ key: "k" }, base)).toEqual({ tipo: "anterior" });
    expect(acaoDoAtalho({ key: "ArrowUp" }, base)).toEqual({ tipo: "anterior" });
    expect(acaoDoAtalho({ key: "o" }, base)).toEqual({ tipo: "abrirArquivo" });
  });

  test("não aprova nem recusa já avaliado, sem seleção ou enquanto salva", () => {
    expect(acaoDoAtalho({ key: "a" }, { ...base, podeAvaliar: false })).toBeNull();
    expect(acaoDoAtalho({ key: "r" }, { ...base, temSelecionado: false })).toBeNull();
    expect(acaoDoAtalho({ key: "a" }, { ...base, salvando: true })).toBeNull();
  });

  test("ignora teclas com Ctrl/Cmd/Alt e o que é digitado num campo", () => {
    expect(acaoDoAtalho({ key: "a", ctrlKey: true }, base)).toBeNull();
    expect(acaoDoAtalho({ key: "r", metaKey: true }, base)).toBeNull();
    expect(acaoDoAtalho({ key: "a", alvo: "INPUT" }, base)).toBeNull();
    expect(acaoDoAtalho({ key: "j", alvo: "SELECT" }, base)).toBeNull();
    expect(acaoDoAtalho({ key: "a", editavel: true }, base)).toBeNull();
  });

  test("na recusa: números escolhem o motivo, Enter confirma e Esc desiste", () => {
    const recusando = { ...base, recusando: true };
    expect(acaoDoAtalho({ key: "3" }, recusando)).toEqual({ tipo: "motivo", indice: 2 });
    expect(acaoDoAtalho({ key: "6" }, recusando)).toBeNull();
    expect(acaoDoAtalho({ key: "Enter", alvo: "INPUT" }, recusando)).toEqual({ tipo: "confirmarRecusa" });
    expect(acaoDoAtalho({ key: "Escape", alvo: "INPUT" }, recusando)).toEqual({ tipo: "cancelarRecusa" });
    // Digitando a observação, o número é texto, não atalho; e A não aprova no meio da recusa.
    expect(acaoDoAtalho({ key: "2", alvo: "INPUT" }, recusando)).toBeNull();
    expect(acaoDoAtalho({ key: "a" }, recusando)).toBeNull();
    expect(acaoDoAtalho({ key: "Enter" }, { ...recusando, salvando: true })).toBeNull();
  });
});

describe("vizinho", () => {
  test("anda um passo sem dar a volta e começa pela ponta quando nada está selecionado", () => {
    const ids = ["a", "b", "c"];
    expect(vizinho(ids, "a", 1)).toBe("b");
    expect(vizinho(ids, "c", 1)).toBe("c");
    expect(vizinho(ids, "a", -1)).toBe("a");
    expect(vizinho(ids, null, 1)).toBe("a");
    expect(vizinho(ids, null, -1)).toBe("c");
    expect(vizinho([], null, 1)).toBeNull();
  });
});
