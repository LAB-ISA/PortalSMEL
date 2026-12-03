"use client";

import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import type { PessoaEspera } from "@/lib/tipos";

type Situacao = "aguardando" | "convocado" | "removido";

interface Grupo {
  categoriaId: string;
  prova: string;
  vagas: number;
  inscritos: number;
}

export function GestaoListaEspera({ pessoas, grupos }: { pessoas: PessoaEspera[]; grupos: Grupo[] }) {
  const [categoria, setCategoria] = useState(grupos[0]?.categoriaId);
  const [situacao, setSituacao] = useState<Record<string, Situacao>>({});
  const [automatica, setAutomatica] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);

  const grupo = grupos.find((g) => g.categoriaId === categoria);
  const fila = pessoas.filter((p) => p.categoriaId === categoria).sort((a, b) => a.posicao - b.posicao);
  const sit = (id: string): Situacao => situacao[id] ?? "aguardando";
  const ativos = fila.filter((p) => sit(p.id) !== "removido");
  const proximo = ativos.find((p) => sit(p.id) === "aguardando");

  function convocar(p: PessoaEspera) {
    setSituacao((s) => ({ ...s, [p.id]: "convocado" }));
    setAviso(`Chamamos ${p.equipe ?? p.atleta}. O e-mail com o link de confirmação vale por 48 horas.`);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {grupos.map((g) => {
          const n = pessoas.filter((p) => p.categoriaId === g.categoriaId && sit(p.id) !== "removido").length;
          const sel = g.categoriaId === categoria;
          return (
            <button
              key={g.categoriaId}
              type="button"
              aria-pressed={sel}
              onClick={() => {
                setCategoria(g.categoriaId);
                setAviso(null);
              }}
              className={cx(
                "flex flex-col gap-1 rounded-3xl border-2 p-4 text-left",
                sel ? "border-tinta bg-white shadow-solida-sm" : "border-linha bg-white hover:border-borda",
              )}
            >
              <span className="text-sm font-bold leading-tight">{g.prova}</span>
              <span className="titulo text-3xl text-roxo">{n}</span>
              <span className="text-xs text-tinta-3">
                na fila · {g.inscritos}/{g.vagas} vagas
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 rounded-3xl border border-linha bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" role="switch" checked={automatica} onChange={(e) => setAutomatica(e.target.checked)} className="peer sr-only" />
          <span aria-hidden className={cx("relative h-7 w-12 shrink-0 rounded-full transition-colors peer-focus-visible:outline-3 peer-focus-visible:outline-turquesa", automatica ? "bg-turquesa-escuro" : "bg-borda")}>
            <span className={cx("absolute top-1 h-5 w-5 rounded-full bg-white transition-all", automatica ? "left-6" : "left-1")} />
          </span>
          <span>
            <span className="font-bold">Chamada automática</span>
            <span className="block text-tinta-3">Quando uma vaga abre, o próximo da fila recebe o convite sozinho.</span>
          </span>
        </label>
        <button type="button" disabled={!proximo} onClick={() => proximo && convocar(proximo)} className={botao("principal", "sm")}>
          <Icone nome="email" tamanho={16} /> Chamar o próximo
        </button>
      </div>

      {aviso && (
        <p role="status" className="flex items-center gap-3 rounded-2xl border-2 border-turquesa bg-turquesa-claro p-3 text-sm font-semibold text-turquesa-profundo">
          <Icone nome="check" /> <span className="flex-1">{aviso}</span>
          <button type="button" aria-label="Fechar aviso" onClick={() => setAviso(null)} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/60">
            <Icone nome="fechar" tamanho={16} />
          </button>
        </p>
      )}

      <section aria-label={`Fila de ${grupo?.prova}`} className="overflow-hidden rounded-3xl border border-linha bg-white">
        <ol>
          {fila.map((p) => {
            const s = sit(p.id);
            return (
              <li key={p.id} className={cx("flex flex-wrap items-center gap-3 border-b border-linha p-4 last:border-0", s === "removido" && "opacity-50")}>
                <span className="titulo flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-areia text-xl text-roxo ring-2 ring-tinta">{p.posicao}</span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className={cx("font-bold", s === "removido" && "line-through")}>{p.equipe ?? p.atleta}</span>
                  <span className="text-sm text-tinta-3">
                    {p.equipe ? `${p.atleta} · ` : ""}
                    {p.contato} · entrou {p.entrouEm}
                  </span>
                </div>
                {s === "convocado" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amarelo-claro px-2.5 py-1 text-xs font-bold text-amarelo-profundo">
                    <Icone nome="relogio" tamanho={14} traco={2.2} /> Chamado · 48h para confirmar
                  </span>
                ) : s === "removido" ? (
                  <span className="text-xs font-semibold text-tinta-3">Removido</span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-areia px-2.5 py-1 text-xs font-bold text-tinta-2">
                    <Icone nome="fila" tamanho={14} traco={2.2} /> Aguardando
                  </span>
                )}
                <div className="flex w-full gap-2 sm:w-auto">
                  {s === "aguardando" && (
                    <button type="button" onClick={() => convocar(p)} className={cx(botao("secundario", "sm"), "flex-1 sm:flex-none")}>
                      Chamar
                    </button>
                  )}
                  {s !== "removido" ? (
                    <button
                      type="button"
                      onClick={() => setSituacao((x) => ({ ...x, [p.id]: "removido" }))}
                      className={cx(botao("fantasma", "sm"), "flex-1 text-pink-profundo sm:flex-none")}
                    >
                      Remover
                    </button>
                  ) : (
                    <button type="button" onClick={() => setSituacao((x) => ({ ...x, [p.id]: "aguardando" }))} className={cx(botao("fantasma", "sm"), "flex-1 sm:flex-none")}>
                      Desfazer
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
