import type { ResumoPendenciasEvento } from "@festival-de-verao/shared-types";
import { describe, expect, it } from "vitest";
import { tarefasDoDia } from "./hoje";

const vazio = { documentosPendentes: 0, listaEspera: 0, inscricoesTotal: 0, filaVencendo: 0, prazosVencendo: 0, categoriasQuaseLotadas: [] };
const eventos = [
  { slug: "festival", nome: "Festival de Verão 2027" },
  { slug: "corrida", nome: "Corrida da Lagoa 2027" },
];

describe("tarefasDoDia", () => {
  it("sem pendências devolve lista vazia", () => {
    expect(tarefasDoDia([{ eventoSlug: "festival", ...vazio }], eventos)).toEqual([]);
  });

  it("monta uma linha por tarefa, com link e as urgentes primeiro", () => {
    const pendencias: ResumoPendenciasEvento[] = [
      {
        eventoSlug: "festival",
        ...vazio,
        documentosPendentes: 3,
        filaVencendo: 1,
        categoriasQuaseLotadas: [{ categoriaId: "c1", modalidade: "Surf", modalidadeSlug: "surf", categoria: "Open", vagas: 32, ocupadas: 30 }],
      },
      { eventoSlug: "corrida", ...vazio, documentosPendentes: 1, prazosVencendo: 2 },
    ];
    expect(tarefasDoDia(pendencias, eventos)).toEqual([
      { texto: "1 convocação da fila vence nas próximas 24 h", evento: "Festival de Verão 2027", href: "/admin/eventos/festival/lista-de-espera", urgente: true },
      { texto: "2 inscrições vencem nas próximas 24 h", evento: "Corrida da Lagoa 2027", href: "/admin/eventos/corrida/inscricoes", urgente: true },
      { texto: "3 documentos esperando análise", evento: "Festival de Verão 2027", href: "/admin/eventos/festival/inscricoes?filtro=analise", urgente: false },
      { texto: "1 documento esperando análise", evento: "Corrida da Lagoa 2027", href: "/admin/eventos/corrida/inscricoes?filtro=analise", urgente: false },
      { texto: "Surf · Open quase lotada: restam 2 de 32 vagas", evento: "Festival de Verão 2027", href: "/admin/eventos/festival/modalidades/surf/categorias", urgente: false },
    ]);
  });

  it("usa o plural certo e ignora evento que o painel não lista", () => {
    const r = tarefasDoDia(
      [
        { eventoSlug: "festival", ...vazio, filaVencendo: 2, prazosVencendo: 1, categoriasQuaseLotadas: [{ categoriaId: "c", modalidade: "Vôlei", modalidadeSlug: "volei", categoria: "Dupla", vagas: 8, ocupadas: 7 }] },
        { eventoSlug: "sumiu", ...vazio, documentosPendentes: 5 },
      ],
      eventos,
    ).map((t) => t.texto);
    expect(r).toEqual([
      "2 convocações da fila vencem nas próximas 24 h",
      "1 inscrição vence nas próximas 24 h",
      "Vôlei · Dupla quase lotada: resta 1 de 8 vagas",
    ]);
  });
});
