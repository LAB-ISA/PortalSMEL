"use client";

import {
  GRUPOS_ESTRUTURA,
  ROTULO_GRUPO_ESTRUTURA,
  ROTULO_SITUACAO_ITEM,
  SITUACOES_ITEM_ESTRUTURA,
  SUGESTOES_ESTRUTURA,
  type ChecklistEstrutura as Checklist,
  type GrupoEstrutura,
  type ItemEstrutura,
  type SituacaoItemEstrutura,
  type TarefaEstrutura,
} from "@festival-de-verao/shared-types";
import { useState, useTransition } from "react";
import {
  criarItemEstrutura,
  criarTarefaEstrutura,
  editarItemEstrutura,
  editarTarefaEstrutura,
  removerItemEstrutura,
  removerTarefaEstrutura,
  type DadosItem,
} from "@/app/admin/(painel)/acoes-estrutura";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";

const SELO: Record<SituacaoItemEstrutura, string> = {
  A_PEDIR: "bg-pink-claro text-pink-profundo",
  PEDIDO: "bg-amarelo-claro text-amarelo-profundo",
  RECEBIDO: "bg-verde-claro text-verde-escuro",
};

const ITEM_VAZIO: DadosItem = { grupo: "tendas", nome: "", quantidade: 1, unidade: "unidades", situacao: "A_PEDIR", fornecedor: null, observacao: null };

type Aviso = { tipo: "ok" | "erro"; texto: string } | null;

/** "10/01" a partir de AAAA-MM-DD. */
function dataCurta(iso: string) {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

/** Hoje em Brasília, AAAA-MM-DD (para dizer se a tarefa está atrasada). */
function hojeBrasilia() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

/**
 * Checklist de estrutura do evento: o material a pedir (por grupo, com quantidade e situação: a pedir, pedido, recebido)
 * e as tarefas da organização (responsável, prazo, feita). As camisas das inscrições aparecem por tamanho, para basear
 * o pedido de camisas.
 */
export function ChecklistEstrutura({ eventoSlug, inicial }: { eventoSlug: string; inicial: Checklist }) {
  const [itens, setItens] = useState(inicial.itens);
  const [tarefas, setTarefas] = useState(inicial.tarefas);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [ocupado, iniciar] = useTransition();
  const [novo, setNovo] = useState<DadosItem>(ITEM_VAZIO);
  const [editando, setEditando] = useState<string | null>(null);
  const [tarefa, setTarefa] = useState({ titulo: "", responsavel: "", prazo: "" });
  const hoje = hojeBrasilia();

  const totalCamisas = inicial.camisetas.reduce((s, c) => s + c.quantidade, 0);
  const recebidos = itens.filter((i) => i.situacao === "RECEBIDO").length;
  const feitas = tarefas.filter((t) => t.concluidaEm).length;

  function rodar<T>(acao: () => Promise<{ ok: boolean; erro?: string; dados?: T }>, depois: (dados: T) => void, mensagem: string) {
    iniciar(async () => {
      const r = await acao();
      if (!r.ok) {
        setAviso({ tipo: "erro", texto: r.erro ?? "Não deu para salvar. Tente de novo." });
        return;
      }
      depois(r.dados as T);
      setAviso({ tipo: "ok", texto: mensagem });
    });
  }

  const trocarItem = (i: ItemEstrutura) => setItens((xs) => xs.map((x) => (x.id === i.id ? i : x)));
  const trocarTarefa = (t: TarefaEstrutura) => setTarefas((xs) => xs.map((x) => (x.id === t.id ? t : x)));

  function adicionarItem(dados: DadosItem) {
    rodar(() => criarItemEstrutura(eventoSlug, dados), (i: ItemEstrutura) => setItens((xs) => [...xs, i]), `${dados.nome} adicionado.`);
  }

  const grupos = GRUPOS_ESTRUTURA.filter((g) => itens.some((i) => i.grupo === g));
  const sugestoes = SUGESTOES_ESTRUTURA.filter((s) => !itens.some((i) => i.nome.toLocaleLowerCase("pt-BR") === s.nome.toLocaleLowerCase("pt-BR")));

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <Resumo rotulo="Itens recebidos" valor={`${recebidos} de ${itens.length}`} />
        <Resumo rotulo="Tarefas feitas" valor={`${feitas} de ${tarefas.length}`} />
        <Resumo rotulo="Camisas nas inscrições" valor={String(totalCamisas)} />
      </div>

      {aviso && (
        <p
          role={aviso.tipo === "erro" ? "alert" : "status"}
          className={cx(
            "flex items-start gap-2 rounded-xl border-2 p-3 text-sm font-semibold",
            aviso.tipo === "erro" ? "border-pink-escuro bg-pink-claro text-pink-profundo" : "border-turquesa bg-turquesa-claro text-turquesa-profundo",
          )}
        >
          <Icone nome={aviso.tipo === "erro" ? "alerta" : "check"} /> {aviso.texto}
        </p>
      )}

      {/* Camisas por tamanho */}
      <section aria-labelledby="titulo-camisas" className="cartao flex flex-col gap-3 p-4 sm:p-5">
        <h2 id="titulo-camisas" className="text-lg font-bold text-marinho">
          Camisas pedidas nas inscrições
        </h2>
        {inicial.camisetas.length === 0 ? (
          <p className="text-sm text-tinta-2">Nenhuma inscrição ativa ainda.</p>
        ) : (
          <>
            <ul className="flex flex-wrap gap-2" aria-label="Camisas por tamanho">
              {inicial.camisetas.map((c) => (
                <li key={c.tamanho} className="flex min-w-16 flex-col items-center rounded-xl border border-marinho/15 px-3 py-2">
                  <span className="text-xs font-semibold text-tinta-2">{c.tamanho}</span>
                  <span className="text-xl font-bold text-marinho tabular-nums">{c.quantidade}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-tinta-3">Conta os atletas das inscrições que não foram canceladas nem recusadas. Use como base e some uma margem para a equipe e as trocas.</p>
          </>
        )}
      </section>

      {/* Material */}
      <section aria-labelledby="titulo-material" className="cartao flex flex-col gap-4 p-4 sm:p-5">
        <h2 id="titulo-material" className="text-lg font-bold text-marinho">
          Material a pedir
        </h2>

        {itens.length === 0 && <p className="text-sm text-tinta-2">Nada na lista ainda. Comece pelas sugestões ou adicione um item abaixo.</p>}

        {grupos.map((g) => (
          <div key={g} className="flex flex-col gap-2">
            <h3 className="text-sm font-bold text-tinta-2">{ROTULO_GRUPO_ESTRUTURA[g]}</h3>
            <ul className="flex flex-col divide-y divide-marinho/10 rounded-xl border border-marinho/15">
              {itens
                .filter((i) => i.grupo === g)
                .map((i) =>
                  editando === i.id ? (
                    <li key={i.id} className="p-3">
                      <FormularioItem
                        inicial={i}
                        rotuloBotao="Salvar"
                        ocupado={ocupado}
                        aoCancelar={() => setEditando(null)}
                        aoSalvar={(dados) =>
                          rodar(
                            () => editarItemEstrutura(i.id, dados),
                            (x: ItemEstrutura) => {
                              trocarItem(x);
                              setEditando(null);
                            },
                            `${dados.nome} salvo.`,
                          )
                        }
                      />
                    </li>
                  ) : (
                    <li key={i.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-semibold">
                          {i.nome} <span className="font-normal text-tinta-2">· {i.quantidade} {i.unidade ?? ""}</span>
                        </span>
                        {(i.fornecedor || i.observacao) && (
                          <span className="text-xs text-tinta-3">{[i.fornecedor && `Pedir a: ${i.fornecedor}`, i.observacao].filter(Boolean).join(" · ")}</span>
                        )}
                      </span>
                      <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-bold", SELO[i.situacao])}>{ROTULO_SITUACAO_ITEM[i.situacao]}</span>
                      <select
                        aria-label={`Situação de ${i.nome}`}
                        className="campo w-auto min-h-10 py-1 text-sm"
                        value={i.situacao}
                        disabled={ocupado}
                        onChange={(e) => {
                          const situacao = e.target.value as SituacaoItemEstrutura;
                          rodar(() => editarItemEstrutura(i.id, { situacao }), trocarItem, `${i.nome}: ${ROTULO_SITUACAO_ITEM[situacao].toLowerCase()}.`);
                        }}
                      >
                        {SITUACOES_ITEM_ESTRUTURA.map((s) => (
                          <option key={s} value={s}>
                            {ROTULO_SITUACAO_ITEM[s]}
                          </option>
                        ))}
                      </select>
                      <button type="button" className={botao("fantasma", "sm")} aria-label={`Editar ${i.nome}`} onClick={() => setEditando(i.id)}>
                        <Icone nome="editar" tamanho={16} />
                      </button>
                      <button
                        type="button"
                        className={botao("fantasma", "sm")}
                        aria-label={`Apagar ${i.nome}`}
                        disabled={ocupado}
                        onClick={() => {
                          if (!window.confirm(`Apagar “${i.nome}” do checklist?`)) return;
                          rodar(() => removerItemEstrutura(i.id), () => setItens((xs) => xs.filter((x) => x.id !== i.id)), `${i.nome} apagado.`);
                        }}
                      >
                        <Icone nome="lixo" tamanho={16} />
                      </button>
                    </li>
                  ),
                )}
            </ul>
          </div>
        ))}

        <div className="flex flex-col gap-3 rounded-xl bg-nevoa p-3 sm:p-4">
          <h3 className="text-sm font-bold text-marinho">Adicionar item</h3>
          <FormularioItem
            key={itens.length}
            inicial={novo}
            rotuloBotao="Adicionar item"
            ocupado={ocupado}
            aoSalvar={(dados) => {
              adicionarItem(dados);
              setNovo({ ...ITEM_VAZIO, grupo: dados.grupo });
            }}
          />
        </div>

        {sugestoes.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-bold text-tinta-2">Sugestões</h3>
            <div className="flex flex-wrap gap-2">
              {sugestoes.map((s) => (
                <button
                  key={s.nome}
                  type="button"
                  className={botao("secundario", "sm")}
                  disabled={ocupado}
                  onClick={() => adicionarItem({ ...ITEM_VAZIO, grupo: s.grupo, nome: s.nome, unidade: s.unidade, quantidade: s.grupo === "camisas" && s.nome === "Camisas dos atletas" ? Math.max(totalCamisas, 1) : 1 })}
                >
                  <Icone nome="mais" tamanho={16} /> {s.nome}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Tarefas */}
      <section aria-labelledby="titulo-tarefas" className="cartao flex flex-col gap-4 p-4 sm:p-5">
        <h2 id="titulo-tarefas" className="text-lg font-bold text-marinho">
          Tarefas
        </h2>
        {tarefas.length === 0 ? (
          <p className="text-sm text-tinta-2">Nenhuma tarefa ainda.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-marinho/10 rounded-xl border border-marinho/15">
            {[...tarefas]
              .sort((a, b) => Number(!!a.concluidaEm) - Number(!!b.concluidaEm) || (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999"))
              .map((t) => {
                const atrasada = !t.concluidaEm && t.prazo && t.prazo < hoje;
                return (
                  <li key={t.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                    <label className="flex min-h-10 min-w-0 flex-1 items-center gap-3">
                      <input
                        type="checkbox"
                        className="size-5 shrink-0 accent-marinho"
                        checked={!!t.concluidaEm}
                        disabled={ocupado}
                        onChange={(e) => {
                          const concluida = e.target.checked;
                          rodar(() => editarTarefaEstrutura(t.id, { concluida }), trocarTarefa, concluida ? `Feito: ${t.titulo}.` : `${t.titulo}: reaberta.`);
                        }}
                      />
                      <span className="flex min-w-0 flex-col">
                        <span className={cx("font-semibold", t.concluidaEm && "text-tinta-3 line-through")}>{t.titulo}</span>
                        <span className="text-xs text-tinta-3">
                          {[t.responsavel, t.prazo && `até ${dataCurta(t.prazo)}`].filter(Boolean).join(" · ") || "Sem responsável nem prazo"}
                        </span>
                      </span>
                    </label>
                    {atrasada && <span className="rounded-full bg-pink-claro px-2.5 py-0.5 text-xs font-bold text-pink-profundo">Atrasada</span>}
                    <button
                      type="button"
                      className={botao("fantasma", "sm")}
                      aria-label={`Apagar a tarefa ${t.titulo}`}
                      disabled={ocupado}
                      onClick={() => {
                        if (!window.confirm(`Apagar a tarefa “${t.titulo}”?`)) return;
                        rodar(() => removerTarefaEstrutura(t.id), () => setTarefas((xs) => xs.filter((x) => x.id !== t.id)), "Tarefa apagada.");
                      }}
                    >
                      <Icone nome="lixo" tamanho={16} />
                    </button>
                  </li>
                );
              })}
          </ul>
        )}

        <form
          className="grid gap-3 rounded-xl bg-nevoa p-3 sm:grid-cols-[2fr_1fr_auto_auto] sm:items-end sm:p-4"
          onSubmit={(e) => {
            e.preventDefault();
            const dados = { titulo: tarefa.titulo.trim(), responsavel: tarefa.responsavel.trim() || null, prazo: tarefa.prazo || null };
            if (!dados.titulo) return;
            rodar(
              () => criarTarefaEstrutura(eventoSlug, dados),
              (t: TarefaEstrutura) => {
                setTarefas((xs) => [...xs, t]);
                setTarefa({ titulo: "", responsavel: "", prazo: "" });
              },
              "Tarefa adicionada.",
            );
          }}
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="tarefa-titulo" className="rotulo">
              Nova tarefa
            </label>
            <input id="tarefa-titulo" className="campo" maxLength={200} value={tarefa.titulo} onChange={(e) => setTarefa({ ...tarefa, titulo: e.target.value })} placeholder="Ex.: confirmar a entrega dos toldos" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="tarefa-responsavel" className="rotulo">
              Responsável
            </label>
            <input id="tarefa-responsavel" className="campo" maxLength={120} value={tarefa.responsavel} onChange={(e) => setTarefa({ ...tarefa, responsavel: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="tarefa-prazo" className="rotulo">
              Prazo
            </label>
            <input id="tarefa-prazo" type="date" className="campo" value={tarefa.prazo} onChange={(e) => setTarefa({ ...tarefa, prazo: e.target.value })} />
          </div>
          <button type="submit" className={botao("principal")} disabled={ocupado || !tarefa.titulo.trim()}>
            Adicionar tarefa
          </button>
        </form>
      </section>
    </div>
  );
}

function Resumo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="cartao flex flex-col gap-1 p-4">
      <span className="text-sm font-semibold text-tinta-2">{rotulo}</span>
      <span className="text-2xl font-bold text-marinho tabular-nums">{valor}</span>
    </div>
  );
}

function FormularioItem({
  inicial,
  rotuloBotao,
  ocupado,
  aoSalvar,
  aoCancelar,
}: {
  inicial: DadosItem;
  rotuloBotao: string;
  ocupado: boolean;
  aoSalvar: (dados: DadosItem) => void;
  aoCancelar?: () => void;
}) {
  const [d, setD] = useState<DadosItem>(inicial);
  const [quantidade, setQuantidade] = useState(String(inicial.quantidade));
  const id = (campo: string) => `${aoCancelar ? "editar" : "novo"}-item-${campo}`;
  const n = Number(quantidade);
  const valido = d.nome.trim() !== "" && quantidade !== "" && Number.isInteger(n) && n >= 0;
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valido) return;
        aoSalvar({
          ...d,
          nome: d.nome.trim(),
          quantidade: n,
          unidade: d.unidade?.trim() || null,
          fornecedor: d.fornecedor?.trim() || null,
          observacao: d.observacao?.trim() || null,
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_2fr_6rem_8rem]">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id("grupo")} className="rotulo">
            Grupo
          </label>
          <select id={id("grupo")} className="campo" value={d.grupo} onChange={(e) => setD({ ...d, grupo: e.target.value as GrupoEstrutura })}>
            {GRUPOS_ESTRUTURA.map((g) => (
              <option key={g} value={g}>
                {ROTULO_GRUPO_ESTRUTURA[g]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id("nome")} className="rotulo">
            Item
          </label>
          <input id={id("nome")} className="campo" maxLength={150} value={d.nome} onChange={(e) => setD({ ...d, nome: e.target.value })} placeholder="Ex.: toldos 3x3" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id("quantidade")} className="rotulo">
            Quantidade
          </label>
          <input id={id("quantidade")} type="number" min={0} className="campo" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id("unidade")} className="rotulo">
            Unidade
          </label>
          <input id={id("unidade")} className="campo" maxLength={30} value={d.unidade ?? ""} onChange={(e) => setD({ ...d, unidade: e.target.value })} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_2fr]">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id("situacao")} className="rotulo">
            Situação
          </label>
          <select id={id("situacao")} className="campo" value={d.situacao} onChange={(e) => setD({ ...d, situacao: e.target.value as SituacaoItemEstrutura })}>
            {SITUACOES_ITEM_ESTRUTURA.map((s) => (
              <option key={s} value={s}>
                {ROTULO_SITUACAO_ITEM[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id("fornecedor")} className="rotulo">
            Pedir a (opcional)
          </label>
          <input id={id("fornecedor")} className="campo" maxLength={150} value={d.fornecedor ?? ""} onChange={(e) => setD({ ...d, fornecedor: e.target.value })} placeholder="Setor ou fornecedor" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id("observacao")} className="rotulo">
            Observação (opcional)
          </label>
          <input id={id("observacao")} className="campo" maxLength={500} value={d.observacao ?? ""} onChange={(e) => setD({ ...d, observacao: e.target.value })} />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={botao("principal", "sm")} disabled={ocupado || !valido}>
          {rotuloBotao}
        </button>
        {aoCancelar && (
          <button type="button" className={botao("fantasma", "sm")} onClick={aoCancelar}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
