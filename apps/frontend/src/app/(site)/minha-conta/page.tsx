import type { Metadata } from "next";
import Link from "next/link";
import { botaoTopo } from "@/components/site/eventos/CabecalhoEvento";
import { Foto } from "@/components/ui/Foto";
import { Icone } from "@/components/ui/Icone";
import { StatusSelo } from "@/components/ui/Selos";
import { TopoPagina } from "@/components/ui/Topo";
import { botao, corOnda, cx } from "@/lib/estilos";
import { buscarCategoria, eventos, meusDocumentos, minhasInscricoes, participante } from "@/lib/dados";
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

export default function PaginaMinhaConta() {
  const recusados = meusDocumentos.filter((d) => d.status === "recusado");
  const naoEnviados = meusDocumentos.filter((d) => d.status === "pendente");
  const equipe = minhasInscricoes.find((i) => i.status === "aguardando_equipe");
  const convitesAbertos = equipe?.equipe?.membros.filter((m) => m.situacao !== "confirmado").length ?? 0;

  const pendencias = [
    ...recusados.map((d) => ({ texto: `${d.tipo} recusado. Envie um novo arquivo.`, href: "/minha-conta/documentos", icone: "alerta" as const })),
    ...naoEnviados.map((d) => ({ texto: `${d.tipo} ainda não enviado.`, href: "/minha-conta/documentos", icone: "upload" as const })),
    ...(equipe && convitesAbertos > 0
      ? [{ texto: `${equipe.equipe?.nome}: ${convitesAbertos} pessoas ainda não confirmaram.`, href: `/minha-conta/inscricoes/${equipe.id}`, icone: "pessoas" as const }]
      : []),
  ];

  const docsOk = meusDocumentos.filter((d) => d.status === "aprovado").length;
  // Inscrições separadas por evento (Festival, Corrida...), na mesma ordem da página de eventos.
  const grupos = agruparPorEvento(minhasInscricoes, (i) => buscarCategoria(i.modalidadeSlug, i.categoriaId)?.modalidade.eventoSlug, eventos);

  return (
    <>
      <TopoPagina titulo="Minha conta" subtitulo={`Olá, ${participante.primeiroNome}. Acompanhe aqui o andamento de cada inscrição.`}>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link href="/eventos" className={botaoTopo.principal}>
            Nova inscrição
          </Link>
          <Link href="/minha-conta/documentos" className={botaoTopo.secundario}>
            Meus documentos
          </Link>
        </div>
      </TopoPagina>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          {pendencias.length > 0 && (
            <section aria-labelledby="titulo-pendencias" className="flex flex-col gap-3 rounded-md border border-laranja bg-laranja-claro p-5">
              <h2 id="titulo-pendencias" className="flex items-center gap-2 text-2xl font-bold text-laranja-profundo">
                <Icone nome="sino" /> {pendencias.length} {pendencias.length === 1 ? "pendência precisa" : "pendências precisam"} de você
              </h2>
              <ul className="flex flex-col gap-2">
                {pendencias.map((p) => (
                  <li key={p.texto}>
                    <Link href={p.href} className="flex min-h-12 items-center gap-3 rounded-md bg-white px-4 py-2 text-sm font-semibold text-tinta ring-1 ring-laranja/30 hover:ring-laranja">
                      <Icone nome={p.icone} tamanho={20} className="shrink-0 text-laranja-escuro" />
                      <span className="flex-1">{p.texto}</span>
                      <Icone nome="seta" tamanho={18} className="shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="titulo-lista" className="flex flex-col gap-4">
            <div className="flex items-end justify-between gap-2">
              <h2 id="titulo-lista" className="text-4xl font-bold text-marinho">
                Minhas inscrições
              </h2>
              <span className="text-sm text-tinta-3">{minhasInscricoes.length} inscrições</span>
            </div>

            {grupos.map(({ evento, itens }, g) => {
              const aFazer = itens.filter((i) => i.status !== "confirmada").length;
              return (
              <details
                key={evento.slug}
                open={grupos.length === 1 || g === 0}
                className="group/evento overflow-hidden rounded-md border border-linha bg-white open:border-marinho/30"
              >
                <summary className="flex cursor-pointer list-none items-center gap-4 p-3 pr-5 transition-colors hover:bg-nevoa sm:gap-5 [&::-webkit-details-marker]:hidden">
                  <Foto src={evento.imagem} sizes="96px" className="h-16 w-20 shrink-0 rounded-sm sm:h-20 sm:w-28" />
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
            <ul className="flex flex-col gap-4">
              {itens.map((i) => {
                const achado = buscarCategoria(i.modalidadeSlug, i.categoriaId);
                if (!achado) return null;
                const { modalidade: m, categoria: c } = achado;
                const feitos = i.linhaDoTempo.filter((e) => e.feito).length;
                const passo = proximoPasso(i);
                const acao = acaoPrincipal(i);
                return (
                  <li key={i.id}>
                    <article className="flex flex-col overflow-hidden rounded-md border border-linha bg-white sm:flex-row">
                      <div className={cx("flex items-center justify-between gap-3 border-b border-linha border-t-4 bg-nevoa p-4 sm:w-44 sm:flex-col sm:items-start sm:border-b-0 sm:border-r sm:border-t-0 sm:border-l-4", corOnda[m.cor].borda)}>
                        <span className="titulo text-3xl leading-none text-marinho">{m.nome}</span>
                        <span className="flex h-11 w-11 items-center justify-center rounded-md bg-white text-marinho ring-1 ring-linha">
                          <Icone nome={m.icone} tamanho={24} />
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col gap-4 p-5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-col">
                            <h4 className="text-lg font-bold text-marinho">{c.nome}</h4>
                            <p className="text-sm text-tinta-3">
                              Protocolo <span className="font-semibold text-tinta-2">{i.protocolo}</span>
                              {i.equipe && <> · {i.equipe.nome}</>}
                            </p>
                          </div>
                          <StatusSelo status={i.status} />
                        </div>

                        <div className="flex flex-col gap-2">
                          <div className="flex gap-1" aria-hidden>
                            {i.linhaDoTempo.map((e, k) => (
                              <span key={k} className={cx("h-2 flex-1 rounded-full", e.feito ? "bg-verde" : "bg-nevoa")} />
                            ))}
                          </div>
                          <p className="text-xs font-semibold text-tinta-3">
                            {feitos} de {i.linhaDoTempo.length} etapas concluídas
                          </p>
                        </div>

                        {passo && (
                          <div className="flex items-start gap-3 rounded-md bg-nevoa p-3 text-sm">
                            <Icone nome={i.status === "confirmada" ? "check" : "relogio"} tamanho={20} className="mt-0.5 shrink-0 text-marinho" />
                            <p>
                              <span className="font-bold">{i.status === "confirmada" ? passo.titulo : `Próximo passo: ${passo.titulo}`}</span>
                              {passo.descricao && <span className="block text-tinta-2">{passo.descricao}</span>}
                              {i.status === "lista_espera" && i.posicaoEspera && (
                                <span className="block font-semibold text-tinta-2">Posição {i.posicaoEspera} na fila.</span>
                              )}
                            </p>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linha pt-4">
                          <span className="flex items-center gap-1.5 text-sm text-tinta-3">
                            <Icone nome="calendario" tamanho={16} /> {m.data} · {m.local}
                          </span>
                          <Link href={acao.href} className={botao(acao.destaque ? "principal" : "secundario", "sm")}>
                            <Icone nome={acao.icone} tamanho={16} /> {acao.rotulo}
                          </Link>
                        </div>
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

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <div className="flex flex-col gap-4 rounded-md bg-nevoa p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-marinho font-placar text-3xl font-bold text-white">{participante.primeiroNome.charAt(0)}</span>
              <div className="flex flex-col">
                <span className="font-placar text-2xl font-bold leading-none text-marinho">{participante.nome}</span>
                <span className="text-sm text-tinta-3">{participante.email}</span>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-tinta-3">Nascimento</dt>
                <dd className="font-semibold">{participante.nascimento}</dd>
              </div>
              <div>
                <dt className="text-tinta-3">Cidade</dt>
                <dd className="font-semibold">{participante.cidade}</dd>
              </div>
              <div>
                <dt className="text-tinta-3">CPF</dt>
                <dd className="font-semibold">***.456.789-**</dd>
              </div>
              <div>
                <dt className="text-tinta-3">Telefone</dt>
                <dd className="font-semibold">{participante.telefone}</dd>
              </div>
            </dl>
            <button type="button" className={botao("secundario", "sm")}>
              <Icone nome="editar" tamanho={16} /> Editar meus dados
            </button>
          </div>

          <Link href="/minha-conta/documentos" className="flex flex-col gap-3 rounded-md border border-linha bg-white p-5 hover:bg-nevoa">
            <span className="flex items-center justify-between text-lg font-bold">
              <span className="font-placar text-2xl text-marinho">Documentos</span> <Icone nome="seta" tamanho={18} className="text-azul" />
            </span>
            <div className="flex gap-1" aria-hidden>
              {meusDocumentos.map((d) => (
                <span key={d.id} className={cx("h-2 flex-1 rounded-full", d.status === "aprovado" ? "bg-verde" : d.status === "em_analise" ? "bg-azul" : "bg-pink-escuro")} />
              ))}
            </div>
            <span className="text-sm text-tinta-2">
              {docsOk} de {meusDocumentos.length} aprovados · {recusados.length + naoEnviados.length} precisam de envio
            </span>
          </Link>

          <div className="flex items-start gap-3 rounded-md border border-linha bg-white p-5 text-sm text-tinta-2">
            <Icone nome="email" className="mt-0.5 shrink-0" />
            <p>Cada mudança de status também chega no seu e-mail.</p>
          </div>
        </aside>
      </div>
    </>
  );
}
