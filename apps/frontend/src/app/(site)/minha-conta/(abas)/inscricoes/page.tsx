import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import type { Metadata } from "next";
import Link from "next/link";
import { Foto } from "@/components/ui/Foto";
import { Icone } from "@/components/ui/Icone";
import { StatusSelo } from "@/components/ui/Selos";
import { botao, corOnda, cx } from "@/lib/estilos";
import { buscarCategoria, eventos, minhasInscricoes } from "@/lib/dados";
import { agruparPorEvento } from "@/lib/portal";
import type { InscricaoParticipante, NomeIcone } from "@/lib/tipos";

export const metadata: Metadata = { title: "Minhas inscrições" };

function proximoPasso(i: InscricaoParticipante) {
  if (i.status === "confirmada") return { titulo: "Tudo certo", descricao: "Apresente o QR code e um documento com foto no check-in." };
  const pendente = i.linhaDoTempo.find((e) => !e.feito);
  return pendente ? { titulo: pendente.titulo, descricao: pendente.descricao } : undefined;
}

function acaoPrincipal(i: InscricaoParticipante): { href: string; rotulo: string; icone: NomeIcone; destaque: boolean } {
  switch (i.status) {
    case "pendente_documentos":
      return { href: "/minha-conta/documentos", rotulo: "Resolver documentos", icone: "upload", destaque: true };
    case "aguardando_equipe":
      return { href: `/minha-conta/inscricoes/${i.id}`, rotulo: "Ver equipe", icone: "pessoas", destaque: true };
    case "confirmada":
      return { href: `/minha-conta/inscricoes/${i.id}`, rotulo: "Ver QR code", icone: "cracha", destaque: false };
    default:
      return { href: `/minha-conta/inscricoes/${i.id}`, rotulo: "Ver detalhes", icone: "olho", destaque: false };
  }
}

export default function PaginaMinhasInscricoes() {
  // Inscrições separadas por evento (Festival, Corrida...), na mesma ordem da página de eventos.
  const grupos = agruparPorEvento(minhasInscricoes, (i) => buscarCategoria(i.modalidadeSlug, i.categoriaId)?.modalidade.eventoSlug, eventos);

  return (
    <>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-6">
          <section aria-labelledby="titulo-lista" className="flex flex-col gap-4">
            <div className="flex items-end justify-between gap-2">
              <h1 id="titulo-lista" className="text-4xl font-bold text-marinho">
                Minhas inscrições
              </h1>
              <span className="text-sm text-tinta-3">{minhasInscricoes.length} inscrições</span>
            </div>

            {grupos.map(({ evento, itens }) => {
              const aFazer = itens.filter((i) => i.status !== "confirmada").length;
              return (
              <details
                key={evento.slug}
                className="group/evento overflow-hidden rounded-md border border-linha bg-white open:border-marinho/30"
              >
                <summary className="flex cursor-pointer list-none items-center gap-4 p-3 pr-5 transition-colors hover:bg-nevoa sm:gap-5 [&::-webkit-details-marker]:hidden">
                  <Foto src={evento.imagem ?? undefined} sizes="96px" className="h-16 w-20 shrink-0 rounded-sm sm:h-20 sm:w-28" />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex items-center gap-2">
                      <span aria-hidden className="h-4 w-1 shrink-0 rounded-full" style={{ backgroundColor: evento.identidade?.corPrincipal ?? "var(--color-azul)" }} />
                      <span className="font-placar text-2xl font-bold leading-none text-marinho sm:text-3xl">
                        {evento.nome} {evento.edicao}
                      </span>
                    </span>
                    <span className="text-sm text-tinta-3">{evento.periodo}</span>
                    <span className="text-sm font-semibold text-tinta-2">
                      {itens.length} {itens.length === 1 ? "categoria inscrita" : "categorias inscritas"}
                      {aFazer > 0 ? (
                        <span className="text-laranja-escuro">, {aFazer} com algo para acompanhar</span>
                      ) : (
                        <span className="text-verde-escuro">, tudo confirmado</span>
                      )}
                    </span>
                  </span>
                  <Icone nome="seta" tamanho={22} className="shrink-0 rotate-90 text-tinta-3 transition-transform group-open/evento:-rotate-90" />
                </summary>
                <div className="flex flex-col gap-4 border-t border-linha bg-nevoa/40 p-3 sm:p-4">
                  <div className="flex justify-end">
                    <Link href={`/eventos/${evento.slug}`} className="text-sm font-semibold text-azul hover:underline">
                      Ver página do evento
                    </Link>
                  </div>
            <ul className="flex flex-col gap-3">
              {itens.map((i) => {
                const achado = buscarCategoria(i.modalidadeSlug, i.categoriaId);
                if (!achado) return null;
                const { modalidade: m, categoria: c } = achado;
                const feitos = i.linhaDoTempo.filter((e) => e.feito).length;
                const passo = proximoPasso(i);
                const acao = acaoPrincipal(i);
                return (
                  <li key={i.id}>
                    <article className={cx("flex flex-col gap-3 rounded-lg border border-l-4 border-linha bg-white p-4", corOnda[m.cor].borda)}>
                      <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-nevoa text-marinho">
                          <PictogramaModalidade modalidade={m} tamanho={22} />
                        </span>
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <h4 className="font-bold leading-snug text-marinho">
                            {m.nome}, {c.nome}
                          </h4>
                          <p className="text-xs text-tinta-3">
                            <span className="font-semibold text-tinta-2">{i.protocolo}</span>
                            {i.equipe && <>, {i.equipe.nome}</>}
                            {" · "}
                            {m.data}, {m.local}
                          </p>
                        </div>
                        <span className="shrink-0">
                          <StatusSelo status={i.status} />
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:flex-nowrap">
                        <div className="flex w-full items-center gap-2 sm:w-36 sm:shrink-0">
                          <div className="flex flex-1 gap-0.5" aria-hidden>
                            {i.linhaDoTempo.map((e, k) => (
                              <span key={k} className={cx("h-1.5 flex-1 rounded-full", e.feito ? "bg-verde" : "bg-nevoa")} />
                            ))}
                          </div>
                          <span className="text-xs font-semibold tabular-nums text-tinta-3">
                            {feitos}/{i.linhaDoTempo.length}
                            <span className="sr-only"> etapas concluídas</span>
                          </span>
                        </div>
                        {passo && (
                          <p className="min-w-0 flex-1 text-sm text-tinta-2">
                            <span className="font-semibold text-tinta">{i.status === "confirmada" ? passo.titulo : `Próximo passo: ${passo.titulo}`}</span>
                            {i.status === "lista_espera" && i.posicaoEspera ? <>, posição {i.posicaoEspera} na fila</> : null}
                          </p>
                        )}
                        <Link href={acao.href} className={cx(botao(acao.destaque ? "principal" : "secundario", "sm"), "shrink-0")}>
                          <Icone nome={acao.icone} tamanho={16} /> {acao.rotulo}
                        </Link>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
                </div>
              </details>
              );
            })}
          </section>
        </div>

      </div>
    </>
  );
}
