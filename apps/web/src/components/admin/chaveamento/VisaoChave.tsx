import type { Agenda, ChaveMontada, GrupoMontado, PartidaChave, RegistrosPartidas } from "@festival-de-verao/shared-types";
import { numerosDoPlacar, resumoDosSets } from "@festival-de-verao/shared-types";
import { Icone } from "@/components/ui/Icone";
import { quandoOnde } from "@/lib/chave-texto";
import { cx } from "@/lib/estilos";

/** Tamanho da letra: o painel usa o normal; o telão, letras grandes para ler de longe. */
export type Escala = "painel" | "telao";

interface Props {
  chave: ChaveMontada;
  /** Hora e quadra de cada partida, quando já definidas. */
  agenda?: Agenda;
  /** Estado registrado (pausada, em revisão). */
  registros?: RegistrosPartidas;
  escala?: Escala;
  /** Painel: o que aparece no lugar do placar (o editor). Sem isto, só mostra. */
  acaoPartida?: (p: PartidaChave) => React.ReactNode;
}

const placarTexto = (p: PartidaChave, lado: "a" | "b") => (p.placar ? String(numerosDoPlacar(p.placar)[lado]) : "");

function Lado({ p, lado, escala }: { p: PartidaChave; lado: "a" | "b"; escala: Escala }) {
  const info = p[lado];
  const venceu = p.vencedor === lado;
  const perdeu = p.vencedor && p.vencedor !== lado;
  return (
    <div className={cx("flex items-center justify-between gap-3", escala === "telao" ? "py-1.5" : "py-1")}>
      <span
        className={cx(
          "min-w-0 truncate",
          !info.participanteId && "italic text-tinta-3",
          venceu && "font-bold text-marinho",
          perdeu && "text-tinta-3",
        )}
        title={info.nome}
      >
        {info.nome}
      </span>
      <span className={cx("shrink-0 tabular-nums", venceu ? "font-bold text-marinho" : "text-tinta-2")}>
        {placarTexto(p, lado)}
        {p.placar?.penaltis ? (
          <span className="ml-1 text-xs font-semibold text-azul">({p.placar.penaltis[lado]})</span>
        ) : (
          p.placar?.desempate === lado && <span className="ml-1 text-xs font-semibold text-azul">(desempate)</span>
        )}
      </span>
    </div>
  );
}

export function CartaoPartida({
  p,
  escala = "painel",
  acao,
  agenda,
  registros,
}: {
  p: PartidaChave;
  escala?: Escala;
  acao?: React.ReactNode;
  agenda?: Agenda;
  registros?: RegistrosPartidas;
}) {
  const estado = registros?.[p.id]?.estado;
  const quando = agenda?.[p.id] ? quandoOnde(agenda[p.id]) : "";
  return (
    <div
      className={cx(
        "flex flex-col rounded-xl border bg-white",
        escala === "telao" ? "gap-1 border-2 p-4 text-2xl" : "gap-0.5 p-3 text-sm",
        p.situacao === "em_andamento" ? "border-pink-escuro" : p.situacao === "pronta" ? "border-azul" : "border-marinho/15",
        p.situacao === "folga" && "border-dashed",
      )}
    >
      <span className={cx("flex items-center justify-between gap-2 font-semibold text-tinta-3", escala === "telao" ? "text-base" : "text-xs")}>
        <span>
          {p.rotulo}
          {p.situacao === "folga" && " · folga, avança direto"}
        {estado === "em_revisao" && " · em revisão"}
        </span>
        {p.situacao === "em_andamento" && (
          <span className="inline-flex items-center gap-1 rounded-full bg-pink-claro px-2 py-0.5 text-[11px] font-bold text-pink-profundo">
            <span aria-hidden className={cx("size-1.5 rounded-full bg-pink-escuro", estado !== "pausada" && "motion-safe:animate-pulse")} />{" "}
            {estado === "pausada" ? "Pausada" : "Ao vivo"}
          </span>
        )}
      </span>
      {quando && <span className={cx("font-bold text-azul-escuro", escala === "telao" ? "text-lg" : "text-xs")}>{quando}</span>}
      <Lado p={p} lado="a" escala={escala} />
      <div className="h-px bg-marinho/10" />
      <Lado p={p} lado="b" escala={escala} />
      {p.placar && resumoDosSets(p.placar) && <span className="text-xs font-semibold tabular-nums text-tinta-3">{resumoDosSets(p.placar)}</span>}
      {acao}
    </div>
  );
}

export function TabelaGrupo({ g, escala = "painel" }: { g: GrupoMontado; escala?: Escala }) {
  const telao = escala === "telao";
  return (
    <div className="overflow-x-auto">
      <table className={cx("w-full border-collapse text-left", telao ? "text-xl" : "text-sm")}>
        <caption className="sr-only">Classificação do {g.nome}</caption>
        <thead>
          <tr className="border-b border-marinho/15 text-tinta-3">
            <th scope="col" className="py-2 pr-2 font-semibold">#</th>
            <th scope="col" className="py-2 pr-2 font-semibold">Participante</th>
            <th scope="col" className="px-2 py-2 text-center font-semibold" title="Pontos">P</th>
            <th scope="col" className="px-2 py-2 text-center font-semibold" title="Jogos">J</th>
            <th scope="col" className="px-2 py-2 text-center font-semibold" title="Vitórias">V</th>
            <th scope="col" className="px-2 py-2 text-center font-semibold" title="Empates">E</th>
            <th scope="col" className="px-2 py-2 text-center font-semibold" title="Derrotas">D</th>
            <th scope="col" className="px-2 py-2 text-center font-semibold" title="Saldo">S</th>
          </tr>
        </thead>
        <tbody>
          {g.tabela.map((l, i) => (
            <tr key={l.participanteId} className={cx("border-b border-marinho/10", i < g.classificados && "bg-turquesa-claro/60")}>
              <td className="py-2 pr-2 tabular-nums">{i + 1}</td>
              <td className="py-2 pr-2 font-semibold">{l.nome}</td>
              <td className="px-2 py-2 text-center font-bold tabular-nums">{l.pontos}</td>
              <td className="px-2 py-2 text-center tabular-nums">{l.jogos}</td>
              <td className="px-2 py-2 text-center tabular-nums">{l.vitorias}</td>
              <td className="px-2 py-2 text-center tabular-nums">{l.empates}</td>
              <td className="px-2 py-2 text-center tabular-nums">{l.derrotas}</td>
              <td className="px-2 py-2 text-center tabular-nums">{l.saldo}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {g.classificados > 0 && (
        <p className={cx("mt-2 text-tinta-3", telao ? "text-base" : "text-xs")}>
          Em destaque, quem passa ({g.classificados} {g.classificados === 1 ? "classificado" : "classificados"}). Critérios: pontos (vitória 3, empate 1),
          vitórias, saldo e pontos marcados (em partidas de sets, contam os sets).
        </p>
      )}
    </div>
  );
}

/** Grupos (tabela e rodadas) e mata-mata (uma coluna por fase), para o painel e para o telão. */
export function VisaoChave({ chave, agenda, registros, escala = "painel", acaoPartida }: Props) {
  const telao = escala === "telao";
  return (
    <div className="flex flex-col gap-6">
      {chave.campeao && (
        <p className={cx("flex items-center gap-3 rounded-xl bg-amarelo-claro p-4 font-bold text-marinho", telao ? "text-4xl" : "text-lg")}>
          <Icone nome="trofeu" tamanho={telao ? 44 : 24} /> Campeão: {chave.campeao.nome}
        </p>
      )}

      {chave.grupos.map((g) => (
        <section key={g.nome} aria-label={g.nome} className="cartao flex flex-col gap-4 p-4 sm:p-5">
          <h3 className={cx("font-bold text-marinho", telao ? "text-3xl" : "text-lg")}>{g.nome}</h3>
          <TabelaGrupo g={g} escala={escala} />
          {!telao && (
            <div className="flex flex-col gap-3">
              {g.rodadas.map((r) => (
                <div key={r.numero} className="flex flex-col gap-2">
                  <h4 className="text-sm font-bold text-tinta-2">Rodada {r.numero}</h4>
                  <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {r.partidas.map((p) => (
                      <CartaoPartida key={p.id} p={p} agenda={agenda} registros={registros} acao={acaoPartida?.(p)} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ))}

      {chave.mataMata.length > 0 && (
        <section aria-label="Mata-mata" className="flex flex-col gap-3">
          <h3 className={cx("font-bold text-marinho", telao ? "text-3xl" : "text-lg")}>Mata-mata</h3>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {chave.mataMata.map((f) => (
              <div key={f.nome} className={cx("flex shrink-0 flex-col gap-3", telao ? "w-96" : "w-64")}>
                <h4 className={cx("font-bold text-tinta-2", telao ? "text-xl" : "text-sm")}>{f.nome}</h4>
                <div className="flex flex-1 flex-col justify-around gap-3">
                  {f.partidas.map((p) => (
                    <CartaoPartida key={p.id} p={p} agenda={agenda} registros={registros} escala={escala} acao={acaoPartida?.(p)} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
