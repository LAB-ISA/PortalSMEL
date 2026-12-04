"use client";

import { botao } from "@/lib/estilos";
import type { FaseMataMata } from "@/lib/tipos";
import { Campo, cartao, jogoNovo } from "./campos";
import { EditorJogo } from "./EditorJogo";

/** Fases do mata-mata (semifinal, disputa de 3º, final...). As equipes são digitadas, com as do campeonato como sugestão. */
export function EditorMataMata({ fases, equipes, local, muda }: { fases: FaseMataMata[]; equipes: string[]; local: string; muda: (f: FaseMataMata[]) => void }) {
  const rodadaSeguinte = fases.flatMap((f) => f.jogos).reduce((m, j) => Math.max(m, j.rodada), 0) || 1;

  return (
    <div className="flex flex-col gap-4">
      {fases.map((f, i) => (
        <section key={i} aria-label={f.nome || `Fase ${i + 1}`} className={cartao}>
          <div className="flex items-end gap-3">
            <Campo rotulo="Nome da fase" className="flex-1">
              {(id) => <input id={id} className="campo" placeholder="Semifinal, Final..." value={f.nome} onChange={(e) => muda(fases.map((x, k) => (k === i ? { ...x, nome: e.target.value } : x)))} />}
            </Campo>
            <button type="button" className={botao("perigo", "sm")} onClick={() => muda(fases.filter((_, k) => k !== i))}>
              Remover fase
            </button>
          </div>
          {f.jogos.map((j, n) => (
            <EditorJogo
              key={j.id}
              jogo={j}
              numero={n + 1}
              sugestoes={equipes}
              muda={(novo) => muda(fases.map((x, k) => (k === i ? { ...x, jogos: x.jogos.map((y) => (y.id === j.id ? novo : y)) } : x)))}
              remove={() => muda(fases.map((x, k) => (k === i ? { ...x, jogos: x.jogos.filter((y) => y.id !== j.id) } : x)))}
            />
          ))}
          <button
            type="button"
            className={`${botao("secundario", "sm")} self-start`}
            onClick={() => muda(fases.map((x, k) => (k === i ? { ...x, jogos: [...x.jogos, jogoNovo({ rodada: rodadaSeguinte, local })] } : x)))}
          >
            Adicionar jogo à fase
          </button>
        </section>
      ))}
      <button type="button" className={`${botao("secundario")} self-start`} onClick={() => muda([...fases, { nome: "", jogos: [] }])}>
        Adicionar fase
      </button>
    </div>
  );
}
