import type { Metadata } from "next";
import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { StatusSelo } from "@/components/ui/Selos";
import { TopoPagina } from "@/components/ui/Topo";
import { botao, corOnda, cx, textoFaixa } from "@/lib/estilos";
import { buscarCategoria, meusDocumentos, minhasInscricoes, participante } from "@/lib/dados";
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

  return (
    <>
      <TopoPagina titulo="Minhas inscrições" subtitulo={`Olá, ${participante.primeiroNome}. Acompanhe aqui o andamento de cada prova.`}>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link href="/modalidades" className={botao("chamada")}>
            <Icone nome="mais" tamanho={18} /> Nova inscrição
          </Link>
          <Link href="/minha-conta/documentos" className={cx(botao("secundario"), "border-white")}>
            <Icone nome="documento" tamanho={18} /> Meus documentos
          </Link>
        </div>
      </TopoPagina>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          {pendencias.length > 0 && (
            <section aria-labelledby="titulo-pendencias" className="flex flex-col gap-3 rounded-3xl border-2 border-pink-escuro bg-pink-claro p-5">
              <h2 id="titulo-pendencias" className="flex items-center gap-2 text-lg font-bold text-pink-profundo">
                <Icone nome="sino" /> {pendencias.length} {pendencias.length === 1 ? "pendência precisa" : "pendências precisam"} de você
              </h2>
              <ul className="flex flex-col gap-2">
                {pendencias.map((p) => (
                  <li key={p.texto}>
                    <Link href={p.href} className="flex min-h-12 items-center gap-3 rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-tinta hover:ring-2 hover:ring-pink-escuro">
                      <Icone nome={p.icone} tamanho={20} className="shrink-0 text-pink-escuro" />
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
              <h2 id="titulo-lista" className="titulo text-3xl text-roxo">
                Provas
              </h2>
              <span className="text-sm text-tinta-3">{minhasInscricoes.length} inscrições</span>
            </div>

            <ul className="flex flex-col gap-4">
              {minhasInscricoes.map((i) => {
                const achado = buscarCategoria(i.modalidadeSlug, i.categoriaId);
                if (!achado) return null;
                const { modalidade: m, categoria: c } = achado;
                const feitos = i.linhaDoTempo.filter((e) => e.feito).length;
                const passo = proximoPasso(i);
                const acao = acaoPrincipal(i);
                return (
                  <li key={i.id}>
                    <article className="flex flex-col overflow-hidden rounded-3xl border-2 border-tinta bg-white shadow-solida-sm sm:flex-row">
                      <div className={cx("flex items-center justify-between gap-3 border-b-2 border-tinta p-4 sm:w-44 sm:flex-col sm:items-start sm:border-b-0 sm:border-r-2", corOnda[m.cor].faixa, textoFaixa[m.cor])}>
                        <span className="titulo text-2xl leading-tight">{m.nome}</span>
                        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-tinta ring-2 ring-tinta">
                          <Icone nome={m.icone} tamanho={24} />
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col gap-4 p-5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-col">
                            <h3 className="text-lg font-bold">{c.nome}</h3>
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
                              <span key={k} className={cx("h-2 flex-1 rounded-full", e.feito ? "bg-turquesa" : "bg-[#efebe5]")} />
                            ))}
                          </div>
                          <p className="text-xs font-semibold text-tinta-3">
                            {feitos} de {i.linhaDoTempo.length} etapas concluídas
                          </p>
                        </div>

                        {passo && (
                          <div className="flex items-start gap-3 rounded-2xl bg-areia p-3 text-sm">
                            <Icone nome={i.status === "confirmada" ? "check" : "relogio"} tamanho={20} className="mt-0.5 shrink-0 text-roxo" />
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
          </section>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <div className="flex flex-col gap-4 rounded-3xl bg-areia p-5">
            <div className="flex items-center gap-3">
              <span className="titulo flex h-14 w-14 items-center justify-center rounded-full bg-amarelo text-2xl ring-2 ring-tinta">M</span>
              <div className="flex flex-col">
                <span className="font-bold">{participante.nome}</span>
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

          <Link href="/minha-conta/documentos" className="flex flex-col gap-3 rounded-3xl border-2 border-tinta bg-white p-5 hover:bg-areia-2">
            <span className="flex items-center justify-between text-lg font-bold">
              Documentos <Icone nome="seta" tamanho={18} />
            </span>
            <div className="flex gap-1" aria-hidden>
              {meusDocumentos.map((d) => (
                <span key={d.id} className={cx("h-2 flex-1 rounded-full", d.status === "aprovado" ? "bg-turquesa" : d.status === "em_analise" ? "bg-roxo" : "bg-pink-escuro")} />
              ))}
            </div>
            <span className="text-sm text-tinta-2">
              {docsOk} de {meusDocumentos.length} aprovados · {recusados.length + naoEnviados.length} precisam de envio
            </span>
          </Link>

          <div className="flex items-start gap-3 rounded-3xl bg-turquesa-claro p-5 text-sm text-turquesa-profundo">
            <Icone nome="email" className="mt-0.5 shrink-0" />
            <p>Cada mudança de status também chega no seu e-mail.</p>
          </div>
        </aside>
      </div>
    </>
  );
}
