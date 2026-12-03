import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icone } from "@/components/ui/Icone";
import { FormatoSelo, IndicadorVagas } from "@/components/ui/Selos";
import { botao, corOnda, cx, textoFaixa } from "@/lib/estilos";
import { eventos, totaisModalidade, unidadeVaga, vagasRestantes } from "@/lib/dados";
import { buscarEvento, buscarModalidadeDoEvento } from "@/lib/portal";

export function generateStaticParams() {
  return eventos.flatMap((e) => e.modalidades.map((m) => ({ evento: e.slug, modalidade: m.slug })));
}

async function carregar(params: PageProps<"/eventos/[evento]/[modalidade]">["params"]) {
  const { evento: eventoSlug, modalidade: modalidadeSlug } = await params;
  const evento = buscarEvento(eventos, eventoSlug);
  const m = evento && buscarModalidadeDoEvento(evento, modalidadeSlug);
  return evento && m ? { evento, m } : undefined;
}

export async function generateMetadata({ params }: PageProps<"/eventos/[evento]/[modalidade]">): Promise<Metadata> {
  const achado = await carregar(params);
  return { title: achado ? `${achado.m.nome} · ${achado.evento.nome}` : "Modalidade" };
}

export default async function PaginaModalidade({ params }: PageProps<"/eventos/[evento]/[modalidade]">) {
  const achado = await carregar(params);
  if (!achado) notFound();
  const { evento, m } = achado;

  const t = totaisModalidade(m);
  const cor = corOnda[m.cor];
  const emBreve = m.situacao === "em_breve";
  const atletas = m.atletasMin === m.atletasMax ? `${m.atletasMin}` : `${m.atletasMin} a ${m.atletasMax}`;

  return (
    <>
      <section className={cx("border-b-2 border-tinta", cor.faixa, textoFaixa[m.cor])}>
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:px-6 sm:py-10">
          <nav aria-label="Você está em" className="flex flex-wrap items-center gap-1 text-sm font-bold">
            <Link href="/eventos" className="hover:underline">
              Eventos
            </Link>
            <Icone nome="seta" tamanho={14} />
            <Link href={`/eventos/${evento.slug}`} className="hover:underline">
              {evento.nome}
            </Link>
            <Icone nome="seta" tamanho={14} />
            <span aria-current="page">{m.nome}</span>
          </nav>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <FormatoSelo formato={m.formato} />
                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-tinta ring-1 ring-tinta">
                  {atletas} atleta{m.atletasMax > 1 ? "s" : ""} por inscrição
                </span>
              </div>
              <h1 className="titulo text-5xl leading-none sm:text-6xl">{m.nome}</h1>
              <p className="max-w-2xl text-base font-medium">{m.descricao}</p>
            </div>
            <span className="hidden h-24 w-24 shrink-0 items-center justify-center rounded-3xl bg-white text-tinta ring-2 ring-tinta sm:flex">
              <Icone nome={m.icone} tamanho={48} />
            </span>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-8">
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { icone: "calendario" as const, rotulo: "Data", valor: m.data },
              { icone: "relogio" as const, rotulo: "Horário", valor: m.horario },
              { icone: "pino" as const, rotulo: "Local", valor: m.local },
              { icone: "cracha" as const, rotulo: "Idade mínima", valor: `${m.idadeMinima} anos` },
            ].map((d) => (
              <div key={d.rotulo} className="flex flex-col gap-1 rounded-2xl bg-areia p-4">
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-tinta-3">
                  <Icone nome={d.icone} tamanho={15} /> {d.rotulo}
                </dt>
                <dd className="font-bold">{d.valor}</dd>
              </div>
            ))}
          </dl>

          <section aria-labelledby="titulo-categorias" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 id="titulo-categorias" className="titulo text-3xl text-roxo">
                Categorias
              </h2>
              {!emBreve && (
                <span className="text-sm text-tinta-3">
                  {t.restantes} {unidadeVaga(m, t.restantes)} livres de {t.vagas}
                </span>
              )}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {m.categorias.map((c) => {
                const lotada = vagasRestantes(c) === 0;
                return (
                  <article key={c.id} className="flex flex-col gap-4 rounded-3xl border-2 border-tinta bg-white p-5 shadow-solida-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-col gap-1">
                        <h3 className="titulo text-2xl">{c.nome}</h3>
                        <p className="text-sm text-tinta-2">{c.descricao}</p>
                      </div>
                      <span className={cx("shrink-0 rounded-full px-2.5 py-1 text-xs font-bold", cor.claro, cor.texto)}>{c.faixaEtaria} anos</span>
                    </div>
                    {emBreve ? (
                      <p className="text-sm font-bold text-roxo">
                        {c.vagas} {unidadeVaga(m, c.vagas)} · inscrições abrem em 15/12
                      </p>
                    ) : (
                      <IndicadorVagas categoria={c} modalidade={m} />
                    )}
                    {emBreve ? (
                      <button type="button" disabled className={botao("secundario")}>
                        Em breve
                      </button>
                    ) : lotada ? (
                      <Link href={`/inscricao/${m.slug}/${c.id}`} className={botao("secundario")}>
                        <Icone nome="fila" tamanho={18} /> Entrar na lista de espera
                      </Link>
                    ) : (
                      <Link href={`/inscricao/${m.slug}/${c.id}`} className={botao("principal")}>
                        {m.formato === "individual" ? "Inscrever-me" : m.formato === "dupla" ? "Inscrever minha dupla" : "Inscrever minha equipe"}
                      </Link>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="titulo text-3xl text-roxo">Regulamento</h2>
            <p className="text-tinta-2">
              Resumo das regras cadastradas pela organização: horários de chegada, equipamentos obrigatórios, critérios de desempate e
              conduta. O regulamento completo vale como parte do termo de responsabilidade.
            </p>
            <a href="#" className="inline-flex min-h-11 items-center gap-2 self-start font-bold text-pink-escuro hover:underline">
              <Icone nome="baixar" tamanho={18} /> Baixar regulamento (PDF fictício)
            </a>
          </section>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <div className="flex flex-col gap-3 rounded-3xl bg-areia p-5">
            <h2 className="text-lg font-bold">Documentos exigidos</h2>
            <ul className="flex flex-col gap-2 text-sm">
              {m.documentos.map((d) => (
                <li key={d} className="flex items-start gap-2">
                  <Icone nome="documento" tamanho={18} className="mt-0.5 shrink-0 text-pink-escuro" />
                  {d}
                </li>
              ))}
            </ul>
            <p className="ajuda">Você pode enviar agora ou depois, pela página Documentos.</p>
          </div>
          {m.formato !== "individual" && (
            <div className="flex flex-col gap-2 rounded-3xl bg-amarelo-claro p-5 text-amarelo-profundo">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <Icone nome="pessoas" /> {m.formato === "dupla" ? "Inscrição em dupla" : "Inscrição em equipe"}
              </h2>
              <p className="text-sm">
                Quem inscreve vira {m.formato === "dupla" ? "o responsável pela dupla" : "capitão"} e convida os colegas por e-mail. A
                inscrição é confirmada quando todos aceitarem.
              </p>
            </div>
          )}
          <div className="flex flex-col gap-2 rounded-3xl border-2 border-laranja bg-laranja-claro p-5 text-laranja-profundo">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Icone nome="escudo" /> Menores de idade
            </h2>
            <p className="text-sm">O responsável recebe um link por e-mail e precisa autorizar antes da confirmação.</p>
          </div>
          <p className="text-sm text-tinta-3">Dúvidas: {m.responsavel}, coordenação da modalidade.</p>
        </aside>
      </div>
    </>
  );
}
