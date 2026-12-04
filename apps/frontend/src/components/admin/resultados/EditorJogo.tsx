"use client";

import { botao } from "@/lib/estilos";
import type { Jogo } from "@/lib/tipos";
import { BotaoIcone, Campo, numeroOuVazio } from "./campos";

/**
 * Um jogo em edição. Com `equipes`, mandante e visitante são escolhidos numa lista (jogos de grupo);
 * sem, são digitados com sugestões (`sugestoes`, para o mata-mata).
 */
export function EditorJogo({
  jogo: j,
  numero,
  equipes,
  sugestoes,
  muda,
  remove,
}: {
  jogo: Jogo;
  numero: number;
  equipes?: string[];
  sugestoes?: string[];
  muda: (j: Jogo) => void;
  remove: () => void;
}) {
  const empate = j.golsMandante !== undefined && j.golsMandante === j.golsVisitante;
  const listaId = `sugestoes-${j.id}`;

  function campoEquipe(lado: "mandante" | "visitante", id: string) {
    const valor = j[lado];
    if (equipes) {
      return (
        <select id={id} className="campo" value={valor} onChange={(e) => muda({ ...j, [lado]: e.target.value })}>
          <option value="">Escolha a equipe</option>
          {equipes.filter((e) => e.trim()).map((e) => (
            <option key={e} value={e}>
              {e}
            </option>
          ))}
        </select>
      );
    }
    return <input id={id} className="campo" list={listaId} value={valor} onChange={(e) => muda({ ...j, [lado]: e.target.value })} />;
  }

  return (
    <fieldset className="flex flex-col gap-3 rounded-2xl border border-linha bg-nevoa/40 p-4">
      <legend className="sr-only">Jogo {numero}</legend>
      <div className="flex items-center justify-between gap-3">
        <p aria-hidden className="font-semibold text-marinho">
          Jogo {numero}
        </p>
        <BotaoIcone icone="lixo" rotulo={`Remover jogo ${numero}`} onClick={remove} perigo />
      </div>
      {sugestoes && (
        <datalist id={listaId}>
          {sugestoes.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}

      <div className="grid gap-3 sm:grid-cols-[6rem_minmax(0,1fr)_7rem_minmax(0,1.4fr)]">
        <Campo rotulo="Rodada">
          {(id) => <input id={id} type="number" min={1} className="campo" value={j.rodada} onChange={(e) => muda({ ...j, rodada: Number(e.target.value) })} />}
        </Campo>
        <Campo rotulo="Data">{(id) => <input id={id} type="date" className="campo" value={j.dataISO} onChange={(e) => muda({ ...j, dataISO: e.target.value })} />}</Campo>
        <Campo rotulo="Horário">
          {(id) => <input id={id} className="campo" placeholder="19h" value={j.horario} onChange={(e) => muda({ ...j, horario: e.target.value })} />}
        </Campo>
        <Campo rotulo="Local">{(id) => <input id={id} className="campo" value={j.local} onChange={(e) => muda({ ...j, local: e.target.value })} />}</Campo>
      </div>

      <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_5rem_auto_5rem_minmax(0,1fr)]">
        <Campo rotulo="Mandante">{(id) => campoEquipe("mandante", id)}</Campo>
        <Campo rotulo="Gols do mandante">
          {(id) => (
            <input id={id} type="number" min={0} max={99} inputMode="numeric" className="campo text-center" value={j.golsMandante ?? ""} onChange={(e) => muda({ ...j, golsMandante: numeroOuVazio(e.target.value) })} />
          )}
        </Campo>
        <span aria-hidden className="hidden pb-3 text-center font-bold text-tinta-3 sm:block">
          x
        </span>
        <Campo rotulo="Gols do visitante">
          {(id) => (
            <input id={id} type="number" min={0} max={99} inputMode="numeric" className="campo text-center" value={j.golsVisitante ?? ""} onChange={(e) => muda({ ...j, golsVisitante: numeroOuVazio(e.target.value) })} />
          )}
        </Campo>
        <Campo rotulo="Visitante">{(id) => campoEquipe("visitante", id)}</Campo>
      </div>

      {j.penaltis ? (
        <div className="grid items-end gap-3 sm:grid-cols-[10rem_10rem_auto]">
          <Campo rotulo="Pênaltis do mandante">
            {(id) => (
              <input id={id} type="number" min={0} max={99} className="campo text-center" value={j.penaltis!.mandante} onChange={(e) => muda({ ...j, penaltis: { ...j.penaltis!, mandante: Number(e.target.value) } })} />
            )}
          </Campo>
          <Campo rotulo="Pênaltis do visitante">
            {(id) => (
              <input id={id} type="number" min={0} max={99} className="campo text-center" value={j.penaltis!.visitante} onChange={(e) => muda({ ...j, penaltis: { ...j.penaltis!, visitante: Number(e.target.value) } })} />
            )}
          </Campo>
          <button type="button" className={botao("fantasma", "sm")} onClick={() => muda({ ...j, penaltis: undefined })}>
            Tirar pênaltis
          </button>
        </div>
      ) : (
        empate && (
          <button type="button" className={`${botao("secundario", "sm")} self-start`} onClick={() => muda({ ...j, penaltis: { mandante: 0, visitante: 0 } })}>
            Foi para os pênaltis
          </button>
        )
      )}
    </fieldset>
  );
}
