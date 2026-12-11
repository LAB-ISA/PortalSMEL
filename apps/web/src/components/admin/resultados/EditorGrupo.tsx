"use client";

import { useState } from "react";
import { TabelaClassificacao } from "@/components/site/resultados/TabelaClassificacao";
import { botao } from "@/lib/estilos";
import type { Grupo } from "@/lib/tipos";
import { BotaoIcone, Campo, cartao, jogoNovo } from "./campos";
import { EditorJogo } from "./EditorJogo";

/** Um grupo em edição: nome, classificados, equipes, jogos e a prévia da tabela calculada. */
export function EditorGrupo({ grupo: g, numero, local, muda, remove }: { grupo: Grupo; numero: number; local: string; muda: (g: Grupo) => void; remove: () => void }) {
  const [novaEquipe, setNovaEquipe] = useState("");
  const rodadaSeguinte = g.jogos.reduce((m, j) => Math.max(m, j.rodada), 0) || 1;

  function adicionarEquipe() {
    const nome = novaEquipe.trim();
    if (!nome) return;
    muda({ ...g, equipes: [...g.equipes, nome] });
    setNovaEquipe("");
  }

  return (
    <section aria-label={g.nome || `Grupo ${numero}`} className={cartao}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-xl font-bold text-azul-escuro">{g.nome || `Grupo ${numero}`}</h3>
        <button type="button" className={botao("perigo", "sm")} onClick={remove}>
          Remover grupo
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <Campo rotulo="Nome do grupo">{(id) => <input id={id} className="campo" value={g.nome} onChange={(e) => muda({ ...g, nome: e.target.value })} />}</Campo>
        <Campo rotulo="Quantas se classificam">
          {(id) => <input id={id} type="number" min={1} className="campo" value={g.classificados} onChange={(e) => muda({ ...g, classificados: Number(e.target.value) })} />}
        </Campo>
      </div>

      <div className="flex flex-col gap-2">
        <h4 className="font-semibold text-tinta">Equipes</h4>
        <ul className="flex flex-col gap-2">
          {g.equipes.map((e, i) => (
            <li key={i} className="flex items-end gap-2">
              <Campo rotulo={`Equipe ${i + 1}`} className="flex-1">
                {(id) => (
                  <input
                    id={id}
                    className="campo"
                    value={e}
                    onChange={(ev) => {
                      const antigo = g.equipes[i];
                      const novo = ev.target.value;
                      // Renomear a equipe atualiza também os jogos dela.
                      muda({
                        ...g,
                        equipes: g.equipes.map((x, k) => (k === i ? novo : x)),
                        jogos: g.jogos.map((j) => ({ ...j, mandante: j.mandante === antigo ? novo : j.mandante, visitante: j.visitante === antigo ? novo : j.visitante })),
                      });
                    }}
                  />
                )}
              </Campo>
              <BotaoIcone icone="lixo" rotulo={`Remover ${e || `equipe ${i + 1}`}`} onClick={() => muda({ ...g, equipes: g.equipes.filter((_, k) => k !== i) })} perigo />
            </li>
          ))}
        </ul>
        <form
          className="flex items-end gap-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            adicionarEquipe();
          }}
        >
          <Campo rotulo="Nova equipe" className="flex-1">
            {(id) => <input id={id} className="campo" value={novaEquipe} onChange={(e) => setNovaEquipe(e.target.value)} />}
          </Campo>
          <button type="submit" className={botao("secundario")}>
            Adicionar equipe
          </button>
        </form>
      </div>

      <div className="flex flex-col gap-3">
        <h4 className="font-semibold text-tinta">Jogos</h4>
        {g.jogos.length === 0 && <p className="text-sm text-tinta-3">Nenhum jogo cadastrado neste grupo.</p>}
        {g.jogos.map((j, i) => (
          <EditorJogo
            key={j.id}
            jogo={j}
            numero={i + 1}
            equipes={g.equipes}
            muda={(novo) => muda({ ...g, jogos: g.jogos.map((x) => (x.id === j.id ? novo : x)) })}
            remove={() => muda({ ...g, jogos: g.jogos.filter((x) => x.id !== j.id) })}
          />
        ))}
        <button type="button" className={`${botao("secundario")} self-start`} onClick={() => muda({ ...g, jogos: [...g.jogos, jogoNovo({ rodada: rodadaSeguinte, local })] })}>
          Adicionar jogo
        </button>
      </div>

      {g.equipes.filter((e) => e.trim()).length >= 2 && (
        <div className="flex flex-col gap-2">
          <h4 className="font-semibold text-tinta">Prévia da tabela</h4>
          <TabelaClassificacao grupo={{ ...g, nome: g.nome || `Grupo ${numero}`, equipes: g.equipes.filter((e) => e.trim()) }} mostrarNome={false} />
        </div>
      )}
    </section>
  );
}
