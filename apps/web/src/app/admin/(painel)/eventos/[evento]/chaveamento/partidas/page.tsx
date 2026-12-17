import { estadoAtual, montarChave, partidasDaChave, ROTULO_ESTADO_PARTIDA, type EstadoPartida } from "@festival-de-verao/shared-types";
import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { CartaoControle } from "@/components/admin/chaveamento/CartaoControle";
import { AtualizarAoVivo } from "@/components/site/eventos/AtualizarAoVivo";
import { buscarChaveamento, listarChaveamentos } from "@/lib/api/chaveamento";
import { cx } from "@/lib/estilos";

export const metadata: Metadata = { title: "Controle de Partidas" };

const FILTROS: (EstadoPartida | "todas")[] = ["todas", "em_andamento", "pausada", "programada", "em_revisao", "finalizada"];
const ORDEM: Record<EstadoPartida, number> = { em_andamento: 0, pausada: 1, em_revisao: 2, programada: 3, finalizada: 4 };
/** A lista é dividida pelo que a pessoa precisa fazer, na ordem de urgência. */
const SECOES: { titulo: string; estados: EstadoPartida[] }[] = [
  { titulo: "Acontecendo agora", estados: ["em_andamento", "pausada"] },
  { titulo: "Aguardando aprovação", estados: ["em_revisao"] },
  { titulo: "A seguir", estados: ["programada"] },
  { titulo: "Encerradas", estados: ["finalizada"] },
];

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
        <span className="text-sm font-semibold text-tinta-2">{rotulo}</span>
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
      <nav aria-label="Filtrar por estado" className="grid grid-cols-3 gap-2 lg:grid-cols-6">
        {FILTROS.map((f) => {
          const total = f === "todas" ? doLocal.length : doLocal.filter((x) => x.estado === f).length;
          return (
            <Link
              key={f}
              href={caminho({ estado: f })}
              aria-current={f === filtro ? "page" : undefined}
              className={cx(
                "flex min-h-16 flex-col items-center justify-center rounded-2xl border px-2 py-2 text-center",
                f === filtro ? "border-marinho bg-marinho text-white" : "border-marinho/15 bg-white text-marinho hover:bg-nevoa",
              )}
            >
              <span className="text-2xl font-bold leading-none tabular-nums">{total}</span>
              <span className="mt-1 text-xs font-semibold">{f === "todas" ? "Todas" : ROTULO_ESTADO_PARTIDA[f]}</span>
            </Link>
          );
        })}
      </nav>
      {(modalidades.length > 1 || quadras.length > 1) && (
        <div className="flex flex-col gap-2 xl:flex-row xl:flex-wrap xl:gap-x-8">
          {grupoDeFiltro("Modalidade", "modalidade", modalidades, modalidade)}
          {grupoDeFiltro("Quadra", "quadra", quadras, quadra)}
        </div>
      )}
      {visiveis.length === 0 ? (
        <SemDados titulo="Nenhuma partida aqui" texto="As partidas aparecem depois do sorteio, quando os dois participantes estão definidos." />
      ) : (
        SECOES.map(({ titulo, estados }) => {
          const daSecao = visiveis.filter((x) => estados.includes(x.estado));
          if (daSecao.length === 0) return null;
          return (
            <section key={titulo} className="flex flex-col gap-3">
              <h2 className="flex items-center gap-2 text-lg font-bold text-marinho">
                {estados.includes("em_andamento") && <span aria-hidden className="size-3 rounded-full bg-pink motion-safe:animate-pulse" />}
                {titulo} <span className="text-sm font-semibold text-tinta-3">({daSecao.length})</span>
              </h2>
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {daSecao.map(({ c, p, estado, agenda }) => (
                  <li key={`${c.categoriaId}-${p.id}`} className="min-w-0">
                    <CartaoControle
                      href={`${base}/chaveamento/${c.categoriaId}/partidas/${p.id}`}
                      partida={p}
                      estado={estado}
                      modalidade={c.modalidade}
                      categoria={c.categoria}
                      agenda={agenda}
                      responsavel={c.registros?.[p.id]?.responsavel?.nome}
                    />
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </>
  );
}
