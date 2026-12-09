import { describe, expect, test } from "vitest";
import { formatarQuando, lerFiltrosHistorico, paramsHistorico } from "./historico";

const ID = "3f2a8c1e-1b2c-4d5e-8f90-123456789abc";

describe("filtros do histórico", () => {
  test("lê da URL só o que é válido", () => {
    expect(lerFiltrosHistorico({ tipo: "documento_recusado", pessoa: ID, busca: "  FV27 ", pagina: "3" })).toEqual({
      tipo: "documento_recusado",
      adminId: ID,
      busca: "FV27",
      pagina: 3,
    });
    expect(lerFiltrosHistorico({ tipo: "apagar_tudo", pessoa: "x", pagina: "-1" })).toEqual({ pagina: 1 });
  });

  test("monta a query para a API e para a tela, sem campos vazios", () => {
    const f = { tipo: "fila_chamada" as const, adminId: ID, pagina: 2 };
    expect(paramsHistorico(f, "api")).toBe(`?tipo=fila_chamada&adminId=${ID}&pagina=2`);
    expect(paramsHistorico(f, "tela")).toBe(`?tipo=fila_chamada&pessoa=${ID}&pagina=2`);
    expect(paramsHistorico({ pagina: 1 }, "tela")).toBe("");
  });

  test("data e hora no fuso de Brasília", () => {
    expect(formatarQuando("2026-12-09T13:05:00Z")).toBe("09/12/2026 às 10:05");
  });
});
