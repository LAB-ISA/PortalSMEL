import type { ChaveamentoAdmin, Placar } from "@festival-de-verao/shared-types";
import { describe, expect, test } from "vitest";
import { aplicarOperacoes, enviarFila, gravarFila, grupoDe, lerFila, type OperacaoOffline, type ResultadoEnvio } from "./filaOffline";

const placar = (a: number, b: number, extra: Partial<Placar> = {}): Placar => ({ a, b, desempate: null, finalizada: false, ...extra });
const op = (id: string, extra: Partial<OperacaoOffline> = {}): OperacaoOffline => ({
  id,
  adminId: "adm",
  categoriaId: "cat",
  partidaId: "m0-0",
  tipo: "placar",
  placar: placar(1, 0),
  criadoEm: "2026-12-18T12:00:00Z",
  versaoBase: 3,
  estado: "pendente",
  ...extra,
});
const chave = (categoriaId: string, partidaId: string, versao: number) => ({ categoriaId, registros: { [partidaId]: { versao } } }) as unknown as ChaveamentoAdmin;

describe("aplicarOperacoes", () => {
  test("iniciar, pontos e pausar mostram o que a pessoa fez, mesmo sem sinal", () => {
    const r = aplicarOperacoes({ estado: "programada", placar: null }, [op("1", { tipo: "acao", acao: "iniciar" }), op("2", { placar: placar(1, 0) }), op("3", { placar: placar(1, 1) }), op("4", { tipo: "acao", acao: "pausar", placar: undefined })]);
    expect(r.estado).toBe("pausada");
    expect(r.placar).toMatchObject({ a: 1, b: 1 });
  });

  test("iniciar sem placar começa em 0 x 0, e finalizar traz o placar final", () => {
    expect(aplicarOperacoes({ estado: "programada", placar: null }, [op("1", { tipo: "acao", acao: "iniciar" })]).placar).toMatchObject({ a: 0, b: 0, finalizada: false });
    const f = aplicarOperacoes({ estado: "em_andamento", placar: placar(2, 1) }, [op("1", { tipo: "acao", acao: "finalizar", placar: placar(2, 1, { finalizada: true }) })]);
    expect(f.estado).toBe("finalizada");
    expect(f.placar?.finalizada).toBe(true);
  });

  test("sem toques guardados nada muda", () => {
    expect(aplicarOperacoes({ estado: "pausada", placar: placar(5, 4) }, [])).toEqual({ estado: "pausada", placar: placar(5, 4) });
  });
});

describe("enviarFila", () => {
  test("envia na ordem e cada toque leva a versão que a resposta do anterior trouxe", async () => {
    const vistas: [string, number | null][] = [];
    const saida = await enviarFila([op("1"), op("2"), op("3")], "adm", async (o, versao) => {
      vistas.push([o.id, versao]);
      return { ok: true, chave: chave("cat", "m0-0", (versao ?? 0) + 1) };
    });
    expect(vistas).toEqual([
      ["1", 3],
      ["2", 4],
      ["3", 5],
    ]);
    expect(saida.ops).toEqual([]);
    expect(saida.enviados).toBe(3);
    expect(saida.chaves).toHaveLength(1);
  });

  test("recusa do servidor deixa a partida parada em conflito e não derruba as outras", async () => {
    const outra = op("9", { partidaId: "m0-1", versaoBase: 0 });
    const saida = await enviarFila([op("1"), op("2"), outra], "adm", async (o): Promise<ResultadoEnvio> => (o.id === "1" ? { ok: false, erro: "Outra pessoa mexeu antes." } : { ok: true, chave: chave("cat", o.partidaId, 1) }));
    expect(saida.ops.map((o) => [o.id, o.estado])).toEqual([
      ["1", "conflito"],
      ["2", "pendente"],
    ]);
    expect(saida.ops[0].erro).toBe("Outra pessoa mexeu antes.");
    expect(saida.enviados).toBe(1);
  });

  test("partida em conflito não é reenviada até a pessoa escolher", async () => {
    let chamadas = 0;
    const saida = await enviarFila([op("1", { estado: "conflito", erro: "x" }), op("2")], "adm", async () => {
      chamadas++;
      return { ok: true };
    });
    expect(chamadas).toBe(0);
    expect(saida.ops).toHaveLength(2);
  });

  test("sem rede nada se perde e o envio para", async () => {
    const saida = await enviarFila([op("1"), op("2")], "adm", async () => {
      throw new Error("sem rede");
    });
    expect(saida.semRede).toBe(true);
    expect(saida.ops.map((o) => o.id)).toEqual(["1", "2"]);
  });

  test("a pessoa que escolheu o placar do aparelho começa pela versão que está valendo", async () => {
    const vistas: (number | null)[] = [];
    await enviarFila([op("1", { atualizar: true }), op("2")], "adm", async (_o, versao) => {
      vistas.push(versao);
      return { ok: true, chave: chave("cat", "m0-0", 8) };
    });
    expect(vistas).toEqual([null, 8]);
  });

  test("só envia os toques de quem está logado", async () => {
    const saida = await enviarFila([op("1", { adminId: "outra" }), op("2")], "adm", async () => ({ ok: true }));
    expect(saida.ops.map((o) => o.id)).toEqual(["1"]);
  });
});

describe("armazenamento", () => {
  const guardado = () => {
    const dados = new Map<string, string>();
    return { getItem: (k: string) => dados.get(k) ?? null, setItem: (k: string, v: string) => void dados.set(k, v) };
  };

  test("guarda e lê de volta, ignorando lixo", () => {
    const a = guardado();
    expect(gravarFila([op("1")], a)).toBe(true);
    expect(lerFila(a)).toHaveLength(1);
    a.setItem("smel-fila-partidas-v1", JSON.stringify([op("1"), { id: 3 }, "x"]));
    expect(lerFila(a)).toHaveLength(1);
    a.setItem("smel-fila-partidas-v1", "{quebrado");
    expect(lerFila(a)).toEqual([]);
  });

  test("avisa quando o aparelho não deixa guardar", () => {
    expect(
      gravarFila([op("1")], {
        setItem: () => {
          throw new Error("cheio");
        },
      }),
    ).toBe(false);
  });

  test("grupo é categoria e partida", () => {
    expect(grupoDe(op("1"))).toBe("cat/m0-0");
  });
});
