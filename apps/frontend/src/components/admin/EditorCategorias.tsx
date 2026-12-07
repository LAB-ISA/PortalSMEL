"use client";

import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx, nomeFormato } from "@/lib/estilos";
import type { Categoria, Modalidade } from "@/lib/tipos";

const generos: Record<Categoria["genero"], string> = {
  masculino: "Masculino",
  feminino: "Feminino",
  misto: "Misto",
  livre: "Livre",
};

function unidade(m: Modalidade) {
  return m.formato === "dupla" ? "duplas" : m.formato === "equipe" ? "equipes" : "atletas";
}

export function EditorCategorias({ modalidade: m }: { modalidade: Modalidade }) {
  const [cats, setCats] = useState<(Categoria & { filaAtiva: boolean })[]>(m.categorias.map((c) => ({ ...c, filaAtiva: true })));
  const [alteradas, setAlteradas] = useState<Set<string>>(new Set());
  const [aviso, setAviso] = useState<string | null>(null);
  const [nova, setNova] = useState({ nome: "", faixa: "18+", genero: "livre" as Categoria["genero"], vagas: 16 });

  function atualiza(id: string, mudanca: Partial<Categoria & { filaAtiva: boolean }>) {
    setAviso(null);
    setCats((x) => x.map((c) => (c.id === id ? { ...c, ...mudanca } : c)));
    setAlteradas((s) => new Set(s).add(id));
  }

  const totalVagas = cats.reduce((s, c) => s + c.vagas, 0);
  const totalInscritos = cats.reduce((s, c) => s + c.inscritos, 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 cartao p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <span>
            <span className="text-tinta-3">Formato </span>
            <strong>{nomeFormato[m.formato]}</strong>
          </span>
          <span>
            <span className="text-tinta-3">Atletas por inscrição </span>
            <strong>{m.atletasMin === m.atletasMax ? m.atletasMin : `${m.atletasMin} a ${m.atletasMax}`}</strong>
          </span>
          <span>
            <span className="text-tinta-3">Vagas contadas em </span>
            <strong>{unidade(m)}</strong>
          </span>
          <span>
            <span className="text-tinta-3">Total </span>
            <strong className="tabular-nums">
              {totalInscritos}/{totalVagas}
            </strong>
          </span>
        </div>
        <button
          type="button"
          disabled={alteradas.size === 0}
          onClick={() => {
            setAviso(`${alteradas.size} ${alteradas.size === 1 ? "categoria atualizada" : "categorias atualizadas"}. No protótipo nada é gravado.`);
            setAlteradas(new Set());
          }}
          className={botao("principal", "sm")}
        >
          <Icone nome="check" tamanho={16} /> Salvar alterações{alteradas.size ? ` (${alteradas.size})` : ""}
        </button>
      </div>

      {aviso && (
        <p role="status" className="flex items-center gap-3 rounded-2xl border-2 border-turquesa bg-turquesa-claro p-4 text-sm font-semibold text-turquesa-profundo">
          <Icone nome="check" /> {aviso}
        </p>
      )}

      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cats.map((c) => {
          const pct = Math.min(100, Math.round((c.inscritos / c.vagas) * 100));
          const lotada = c.inscritos >= c.vagas;
          const abaixo = c.vagas < c.inscritos;
          return (
            <li key={c.id}>
              <article className={cx("flex h-full flex-col gap-4 rounded-2xl border-2 bg-white p-5", alteradas.has(c.id) ? "border-pink-escuro" : "border-linha")}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col">
                    <h3 className="titulo text-2xl leading-tight">{c.nome}</h3>
                    <p className="text-sm text-tinta-3">
                      {c.faixaEtaria} anos · {generos[c.genero]}
                    </p>
                  </div>
                  {lotada ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-areia px-2.5 py-1 text-xs font-bold text-tinta-2">
                      <Icone nome="parar" tamanho={13} traco={2.2} /> Lotada
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-turquesa-claro px-2.5 py-1 text-xs font-bold text-turquesa-profundo">
                      <Icone nome="check" tamanho={13} traco={2.2} /> Com vagas
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor={`vagas-${c.id}`} className="rotulo">
                    Limite de vagas ({unidade(m)})
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Diminuir vagas"
                      onClick={() => atualiza(c.id, { vagas: Math.max(1, c.vagas - 1) })}
                      className="flex h-12 w-12 items-center justify-center rounded-xl border border-marinho/25 text-xl font-bold text-marinho hover:bg-nevoa"
                    >
                      −
                    </button>
                    <input
                      id={`vagas-${c.id}`}
                      type="number"
                      min={1}
                      value={c.vagas}
                      onChange={(e) => atualiza(c.id, { vagas: Math.max(1, Number(e.target.value) || 1) })}
                      className={cx("campo w-24 text-center text-lg font-bold tabular-nums", abaixo && "border-pink-escuro")}
                      aria-describedby={`ajuda-${c.id}`}
                    />
                    <button
                      type="button"
                      aria-label="Aumentar vagas"
                      onClick={() => atualiza(c.id, { vagas: c.vagas + 1 })}
                      className="flex h-12 w-12 items-center justify-center rounded-xl border border-marinho/25 text-xl font-bold text-marinho hover:bg-nevoa"
                    >
                      +
                    </button>
                  </div>
                  <p id={`ajuda-${c.id}`} className={cx("text-xs", abaixo ? "font-bold text-pink-profundo" : "text-tinta-3")}>
                    {abaixo ? `Não pode ficar abaixo dos ${c.inscritos} já inscritos.` : `${c.inscritos} inscritos · ${Math.max(0, c.vagas - c.inscritos)} livres`}
                  </p>
                </div>

                <div className="h-2.5 rounded-full bg-[#efebe5]" role="progressbar" aria-label={`Ocupação de ${c.nome}`} aria-valuemin={0} aria-valuemax={c.vagas} aria-valuenow={c.inscritos}>
                  <div className={cx("h-full rounded-full", lotada ? "bg-tinta-3" : pct >= 80 ? "bg-laranja" : "bg-turquesa")} style={{ width: `${pct}%` }} />
                </div>

                <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm">
                  <span>
                    <span className="font-semibold">Lista de espera</span>
                    {c.listaEspera > 0 && <span className="text-tinta-3"> · {c.listaEspera} na fila</span>}
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={c.filaAtiva}
                    onChange={(e) => atualiza(c.id, { filaAtiva: e.target.checked })}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden
                    className={cx(
                      "relative h-7 w-12 shrink-0 rounded-full transition-colors peer-focus-visible:outline-3 peer-focus-visible:outline-turquesa",
                      c.filaAtiva ? "bg-turquesa-escuro" : "bg-borda",
                    )}
                  >
                    <span className={cx("absolute top-1 h-5 w-5 rounded-full bg-white transition-all", c.filaAtiva ? "left-6" : "left-1")} />
                  </span>
                </label>

                <div className="mt-auto flex gap-2 border-t border-linha pt-4">
                  <button type="button" className={botao("fantasma", "sm")}>
                    <Icone nome="editar" tamanho={16} /> Editar
                  </button>
                  <button
                    type="button"
                    disabled={c.inscritos > 0}
                    title={c.inscritos > 0 ? "Categorias com inscritos não podem ser removidas" : undefined}
                    onClick={() => setCats((x) => x.filter((y) => y.id !== c.id))}
                    className={cx(botao("fantasma", "sm"), "ml-auto text-pink-profundo")}
                  >
                    <Icone nome="lixo" tamanho={16} /> Remover
                  </button>
                </div>
              </article>
            </li>
          );
        })}
      </ul>

      <form
        className="flex flex-col gap-4 rounded-2xl border-2 border-dashed border-borda bg-white p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!nova.nome.trim()) return;
          const id = `nova-${cats.length}`;
          setCats((x) => [...x, { id, slug: id, nome: nova.nome, descricao: "", faixaEtaria: nova.faixa, idadeMinima: null, idadeMaxima: null, atletasMin: m.atletasMin, atletasMax: m.atletasMax, genero: nova.genero, vagas: nova.vagas, inscritos: 0, listaEspera: 0, filaAtiva: true }]);
          setAlteradas((s) => new Set(s).add(id));
          setNova({ nome: "", faixa: "18+", genero: "livre", vagas: 16 });
        }}
      >
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Icone nome="mais" /> Nova categoria em {m.nome}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr_auto] xl:items-end">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="nc-nome" className="rotulo">
              Nome
            </label>
            <input id="nc-nome" className="campo" placeholder="Ex.: Master 40+" value={nova.nome} onChange={(e) => setNova((x) => ({ ...x, nome: e.target.value }))} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="nc-faixa" className="rotulo">
              Faixa etária
            </label>
            <input id="nc-faixa" className="campo" value={nova.faixa} onChange={(e) => setNova((x) => ({ ...x, faixa: e.target.value }))} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="nc-genero" className="rotulo">
              Gênero
            </label>
            <select id="nc-genero" className="campo" value={nova.genero} onChange={(e) => setNova((x) => ({ ...x, genero: e.target.value as Categoria["genero"] }))}>
              {Object.entries(generos).map(([v, r]) => (
                <option key={v} value={v}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="nc-vagas" className="rotulo">
              Vagas
            </label>
            <input id="nc-vagas" type="number" min={1} className="campo" value={nova.vagas} onChange={(e) => setNova((x) => ({ ...x, vagas: Number(e.target.value) || 1 }))} />
          </div>
          <button type="submit" className={botao("secundario")}>
            Adicionar
          </button>
        </div>
      </form>
    </div>
  );
}
