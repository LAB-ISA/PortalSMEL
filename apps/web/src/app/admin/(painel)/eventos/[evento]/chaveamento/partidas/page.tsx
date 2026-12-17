import { estadoAtual, montarChave, partidasDaChave, ROTULO_ESTADO_PARTIDA, type EstadoPartida } from "@festival-de-verao/shared-types";
import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { CLASSE_ESTADO_PARTIDA } from "@/components/admin/chaveamento/estadoPartida";
import { AtualizarAoVivo } from "@/components/site/eventos/AtualizarAoVivo";
import { buscarChaveamento, listarChaveamentos } from "@/lib/api/chaveamento";
import { cx } from "@/lib/estilos";

export const metadata: Metadata = { title: "Controle de Partidas" };

const FILTROS: (EstadoPartida | "todas")[] = ["todas", "em_andamento", "pausada", "programada", "em_revisao", "finalizada"];
const ORDEM: Record<EstadoPartida, number> = { em_andamento: 0, pausada: 1, em_revisao: 2, programada: 3, finalizada: 4 };

export default async function PaginaPartidas({ params, searchParams }: PageProps<"/admin/eventos/[evento]/chaveamento/partidas">) {
  const { evento, token, base } = await eventoDaRota(params);
  const { estado: pedido, modalidade: pedidaModalidade, quadra: pedidaQuadra } = await searchParams;
  const filtro = FILTROS.find((f) => f === pedido) ?? "todas";
  // Só as categorias com sorteio; o gestor de modalidade recebe só as dele.
  const resumos = (await listarChaveamentos(token, evento.slug)).filter((r) => r.situacao !== "sem_sorteio");
  const chaves = await Promise.all(resumos.map((r) => buscarChaveamento(token, r.categoriaId)));

  const partidas = chaves
    .flatMap((c) => {
      if (!c.estrutura) return [];
      const nomes = Object.fromEntries(c.participantes.map((p) => [p.id, p.nome]));
      return partidasDaChave(montarChave(c.estrutura, c.placares, nomes))
        .filter((p) => p.situacao !== "folga" && p.situacao !== "aguardando")
        .map((p) => ({ c, p, estado: estadoAtual(c.registros?.[p.id]?.estado, p.placar), agenda: c.agenda[p.id] }));
    })
    .sort(
      (x, y) =>
        ORDEM[x.estado] - ORDEM[y.estado] ||
        (x.agenda?.horario ?? "99").localeCompare(y.agenda?.horario ?? "99", "pt-BR", { numeric: true }) ||
        x.c.modalidade.localeCompare(y.c.modalidade, "pt-BR"),
    );
  const modalidades = [...new Set(partidas.map((x) => x.c.modalidade))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const quadras = [...new Set(partidas.flatMap((x) => x.agenda?.quadra ?? []))].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));
  const modalidade = modalidades.find((m) => m === pedidaModalidade);
  const quadra = quadras.find((q) => q === pedidaQuadra);
  // Modalidade e quadra valem juntas; os contadores de estado são do que sobrou.
  const doLocal = partidas.filter((x) => (!modalidade || x.c.modalidade === modalidade) && (!quadra || x.agenda?.quadra === quadra));
  const visiveis = filtro === "todas" ? doLocal : doLocal.filter((x) => x.estado === filtro);

  const caminho = (muda: { estado?: string; modalidade?: string; quadra?: string }) => {
    const q = new URLSearchParams();
    const v = { estado: filtro === "todas" ? undefined : filtro, modalidade, quadra, ...muda };
    for (const [k, valor] of Object.entries(v)) if (valor && valor !== "todas") q.set(k, valor);
    return `${base}/chaveamento/partidas${q.size ? `?${q}` : ""}`;
  };
  const chip = (ativo: boolean) =>
    cx(
      "inline-flex min-h-10 items-center rounded-full border px-3.5 text-sm font-semibold",
      ativo ? "border-marinho bg-marinho text-white" : "border-marinho/25 bg-white text-marinho hover:bg-nevoa",
    );
  const grupoDeFiltro = (rotulo: string, chave: "modalidade" | "quadra", opcoes: string[], atual: string | undefined) =>
    opcoes.length > 1 && (
      <nav aria-label={`Filtrar por ${rotulo.toLowerCase()}`} className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-tinta-2">{rotulo}:</span>
        {[undefined, ...opcoes].map((o) => (
          <Link key={o ?? ""} href={caminho({ [chave]: o ?? "" })} aria-current={o === atual ? "page" : undefined} className={chip(o === atual)}>
            {o ?? "Todas"}
          </Link>
        ))}
      </nav>
    );

  return (
    <>
      <CabecalhoAdmin titulo="Controle de Partidas" descricao="Toque numa partida para iniciar, marcar os pontos, pausar e finalizar." />
      <AtualizarAoVivo intervaloMs={20_000} />
      <nav aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <Link key={f} href={caminho({ estado: f })} aria-current={f === filtro ? "page" : undefined} className={chip(f === filtro)}>
            {f === "todas" ? "Todas" : ROTULO_ESTADO_PARTIDA[f]} ({f === "todas" ? doLocal.length : doLocal.filter((x) => x.estado === f).length})
          </Link>
        ))}
      </nav>
      {grupoDeFiltro("Modalidade", "modalidade", modalidades, modalidade)}
      {grupoDeFiltro("Quadra", "quadra", quadras, quadra)}
      {visiveis.length === 0 ? (
        <SemDados titulo="Nenhuma partida aqui" texto="As partidas aparecem depois do sorteio, quando os dois participantes estão definidos." />
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {visiveis.map(({ c, p, estado, agenda }) => (
            <li key={`${c.categoriaId}-${p.id}`} className="min-w-0">
              <Link href={`${base}/chaveamento/${c.categoriaId}/partidas/${p.id}`} className="cartao flex h-full flex-col gap-1.5 p-4 hover:bg-nevoa">
                <span className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-xs font-semibold text-tinta-3">
                    {c.modalidade} · {c.categoria} · {p.rotulo}
                  </span>
                  <span className={cx("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold", CLASSE_ESTADO_PARTIDA[estado])}>{ROTULO_ESTADO_PARTIDA[estado]}</span>
                </span>
                {(["a", "b"] as const).map((lado) => (
                  <span key={lado} className="flex items-center justify-between gap-3 font-bold text-marinho">
                    <span className="min-w-0 truncate">{p[lado].nome}</span>
                    <span className="tabular-nums">{p.placar ? p.placar[lado] : ""}</span>
                  </span>
                ))}
                <span className="text-xs text-tinta-2">
                  {[agenda?.horario, agenda?.quadra].filter(Boolean).join(" · ") || "Sem hora e quadra"}
                  {(estado === "em_andamento" || estado === "pausada") && c.registros?.[p.id]?.responsavel && ` · ${c.registros[p.id].responsavel!.nome}`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
