import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fonteVitrine } from "@/components/ui/fonteVitrine";
import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import { TopoFestival } from "@/components/site/eventos/TopoFestival";
import { AberturaInicio } from "@/components/site/inicio/AberturaInicio";
import { AdicionarAgenda } from "@/components/ui/AdicionarAgenda";
import { AtualizarNaAbertura } from "@/components/site/AtualizarNaAbertura";
import { categoriaAbertaAgora, proximaAbertura, textoAbertura } from "@/lib/abertura";
import { Icone } from "@/components/ui/Icone";
import { LinhasQuadra } from "@/components/ui/LinhasQuadra";
import { IndicadorVagas } from "@/components/ui/Selos";
import { botao, botaoFestival, circuloSobreRoxo, corOnda, cx, textoFaixa } from "@/lib/estilos";
import { connection } from "next/server";
import { buscarDependentes, usuarioAtual } from "@/lib/api/conta";
import { buscarEventoPorSlug, buscarModalidade } from "@/lib/api/conteudo";
import { lerToken } from "@/lib/api/sessao";
import { metadadosCompartilhar } from "@/lib/compartilhar";
import { FOTO_PADRAO } from "@/lib/fotos";
import { categoriasParaPessoas, type PessoaDaConta } from "@/lib/minha-categoria";
import { origemDoSite } from "@/lib/api/origem";
import { provaParaAgenda } from "@/lib/agenda-prova";
import { SLUG_FESTIVAL, totaisModalidade, unidadeVaga, vagasRestantes, rotuloFormato, textoIdade } from "@/lib/portal";
import type { Categoria } from "@/lib/tipos";

/** A pessoa logada e os dependentes dela, para destacar as categorias de cada um; null sem login. */
async function pessoasDaConta(): Promise<PessoaDaConta[] | null> {
  const perfil = await usuarioAtual().catch(() => null);
  const token = await lerToken("usuario");
  if (!perfil || !token) return null;
  const dependentes = await buscarDependentes(token).catch(() => []);
  return [perfil, ...dependentes].map((p) => ({ nome: p.nomeCompleto, dataNascimento: p.dataNascimento, genero: p.genero }));
}

async function carregar(params: PageProps<"/eventos/[evento]/[modalidade]">["params"]) {
  await connection();
  const { evento: eventoSlug, modalidade: modalidadeSlug } = await params;
  const [evento, m] = await Promise.all([buscarEventoPorSlug(eventoSlug), buscarModalidade(eventoSlug, modalidadeSlug)]);
  return evento && m ? { evento, m } : undefined;
}

export async function generateMetadata({ params }: PageProps<"/eventos/[evento]/[modalidade]">): Promise<Metadata> {
  const achado = await carregar(params);
  if (!achado) return { title: "Modalidade" };
  const { evento, m } = achado;
  return metadadosCompartilhar(
    {
      titulo: `${m.nome} · ${evento.nome}`,
      descricao: m.descricao || evento.resumo,
      imagem: evento.imagem ?? FOTO_PADRAO.eventos,
      caminho: `/eventos/${evento.slug}/${m.slug}`,
    },
    await origemDoSite(),
  );
}

export default async function PaginaModalidade({ params }: PageProps<"/eventos/[evento]/[modalidade]">) {
  const achado = await carregar(params);
  if (!achado) notFound();
  const { evento, m } = achado;

  const t = totaisModalidade(m);
  const cor = corOnda[m.cor];
  const emBreve = m.situacao === "em_breve";
  // Já depois do connection(): a página é montada a cada pedido, então a hora é a de agora.
  const agora = new Date();
  // Próxima abertura entre as categorias (da modalidade em breve ou de uma categoria que ainda espera a hora).
  const proxima = proximaAbertura(m.categorias, agora);
  const abreEm = emBreve ? proxima : null;
  // Sem categoria (prova nova ou aulão só na programação): a página mostra dia, hora e local, sem o que é de inscrição.
  const semCategorias = m.categorias.length === 0;
  const doFestival = evento.slug === SLUG_FESTIVAL;
  // A inscrição pelo site existe só para o Festival, e só com a modalidade aberta.
  const inscreve = doFestival && m.situacao === "aberta";
  const btn = (v: "principal" | "secundario") => (doFestival ? botaoFestival(v) : botao(v));
  // Botão do cartão de categoria: o formato dos cartões de documento e do formulário de inscrição; no Festival, rosa.
  const btnCartao = (v: "principal" | "secundario") =>
    cx(botao(doFestival && v === "principal" ? "festival" : v, "sm"), "min-h-11 px-5");
  const atletas = m.atletasMin === m.atletasMax ? `${m.atletasMin}` : `${m.atletasMin} a ${m.atletasMax}`;
  const pessoas = await pessoasDaConta();
  const destaque = pessoas ? categoriasParaPessoas(m.categorias, pessoas, Number((m.dataISO || evento.dataInicio).slice(0, 4))) : null;
  const porId = new Map(m.categorias.map((c) => [c.id, c]));

  const cartao = (c: Categoria, servePara?: string[]) => {
    const lotada = vagasRestantes(c) === 0;
    // Categoria que ainda espera a hora da abertura (a modalidade pode já estar aberta em outra categoria).
    const aguarda = !categoriaAbertaAgora(c, agora) && c.inscricoesAbertas && c.abreEm !== null && new Date(c.abreEm) > agora;
    const naoAbriu = emBreve || aguarda;
    return (
      // Mesmo formato dos cartões de Meus documentos: borda clara, ícone num quadrado, selos neutros e a ação à direita.
      <article key={c.id} className={cx("flex flex-col gap-4 rounded-md bg-white p-5", doFestival ? "border border-pink-escuro/35" : "border-2 border-linha")}>
        <div className="flex items-start gap-3">
          <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-nevoa text-tinta-2">
            <PictogramaModalidade modalidade={m} tamanho={24} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <h3 className="font-bold text-tinta">{c.nome}</h3>
            <p className="text-sm text-tinta-3">{[textoIdade(c.faixaEtaria), c.descricao].filter(Boolean).join(" · ")}</p>
          </div>
          {(naoAbriu || lotada) && (
            <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-sm bg-nevoa px-2 py-0.5 text-xs font-bold text-tinta-2 ring-1 ring-inset ring-linha">
              {aguarda && c.abreEm ? textoAbertura(c.abreEm) : naoAbriu ? "Em breve" : "Lotada"}
            </span>
          )}
        </div>
        {servePara && (
          <p className="inline-flex items-center gap-1 self-start rounded-sm bg-azul-claro px-2 py-0.5 text-xs font-bold text-azul-escuro">
            <Icone nome="check" tamanho={13} traco={2.4} /> Serve para: {servePara.join(", ")}
          </p>
        )}
        <div className="mt-auto flex flex-col gap-4 border-t border-linha pt-4">
          {naoAbriu ? (
            <p className="text-sm font-bold text-tinta-2">
              {c.vagas} {unidadeVaga(m, c.vagas)} · inscrições ainda não abriram
            </p>
          ) : (
            <IndicadorVagas categoria={c} modalidade={m} />
          )}
          <div className="flex justify-end">
            {!inscreve || aguarda ? (
              <button type="button" disabled className={btnCartao("secundario")}>
                {naoAbriu ? "Em breve" : doFestival ? "Inscrições encerradas" : "Inscrições pelo site indisponíveis"}
              </button>
            ) : lotada ? (
              <Link href={`/inscricao/${m.slug}/${c.id}`} className={btnCartao("secundario")}>
                <Icone nome="fila" tamanho={17} /> Entrar na lista de espera
              </Link>
            ) : (
              <Link href={`/inscricao/${m.slug}/${c.id}`} className={btnCartao("principal")}>
                {m.formato === "individual" ? "Inscrever-me" : m.formato === "dupla" ? "Inscrever minha dupla" : "Inscrever minha equipe"}
              </Link>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className={doFestival ? "tema-festival" : undefined}>
      {proxima && <AtualizarNaAbertura abreEm={proxima} />}
      {doFestival && (
        // Mesma abertura da página do Festival, na cor e com o ícone da modalidade.
        <AberturaInicio cor={`var(--color-${m.cor})`} classeTexto={textoFaixa[m.cor]}>
          <span className="abertura-logo flex flex-col items-center gap-4 text-center">
            <span className="flex size-32 items-center justify-center rounded-full border-[3px] border-tinta bg-white text-tinta shadow-solida sm:size-40">
              <PictogramaModalidade modalidade={m} tamanho={84} />
            </span>
            <span className={`${fonteVitrine} text-5xl leading-none sm:text-7xl`}>{m.nome}</span>
          </span>
        </AberturaInicio>
      )}
      {doFestival ? (
        <TopoFestival modalidade={m} titulo={m.nome} subtitulo={m.descricao}>
          <div className="flex items-center gap-3">
            <span className={cx("flex size-11 items-center justify-center rounded-full ring-2 ring-white", circuloSobreRoxo(m.cor))}>
              <PictogramaModalidade modalidade={m} tamanho={26} />
            </span>
            {!semCategorias && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-tinta">
                <Icone nome={m.formato === "individual" ? "cracha" : "pessoas"} tamanho={13} traco={2.2} />
                {rotuloFormato(m)} · {atletas} atleta{m.atletasMax > 1 ? "s" : ""} por inscrição
              </span>
            )}
          </div>
        </TopoFestival>
      ) : (
        <section className="relative isolate overflow-hidden bg-marinho text-white">
          <LinhasQuadra className="absolute -right-32 top-1/2 -z-10 h-[34rem] w-[34rem] -translate-y-1/2 text-white/[0.07] sm:right-0" />
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 pb-12 pt-6 sm:px-6 sm:pt-8">
            <nav aria-label="Você está em" className="flex flex-wrap items-center gap-1 text-sm text-white/70">
              <Link href="/eventos" className="hover:text-white hover:underline">
                Eventos
              </Link>
              <Icone nome="seta" tamanho={14} />
              <Link href={`/eventos/${evento.slug}`} className="hover:text-white hover:underline">
                {evento.nome}
              </Link>
              <Icone nome="seta" tamanho={14} />
              <span aria-current="page" className="font-semibold text-white">
                {m.nome}
              </span>
            </nav>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-col gap-3">
                {!semCategorias && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-sm bg-white/10 px-2 py-0.5 text-xs font-bold text-white ring-1 ring-inset ring-white/25">
                      <Icone nome={m.formato === "individual" ? "cracha" : "pessoas"} tamanho={13} traco={2.2} />
                      {rotuloFormato(m)}
                    </span>
                    <span className="rounded-sm bg-white/10 px-2 py-0.5 text-xs font-bold text-white ring-1 ring-inset ring-white/25">
                      {atletas} atleta{m.atletasMax > 1 ? "s" : ""} por inscrição
                    </span>
                  </div>
                )}
                <h1 className="text-6xl font-bold leading-[0.9] sm:text-7xl">{m.nome}</h1>
                <p className="max-w-2xl text-lg text-white/80">{m.descricao}</p>
              </div>
              <span className="hidden h-24 w-24 shrink-0 items-center justify-center rounded-md bg-white/10 text-white ring-1 ring-white/20 sm:flex">
                <Icone nome={m.icone} tamanho={48} />
              </span>
            </div>
          </div>
          <div aria-hidden className={cx("h-1.5", cor.faixa)} />
        </section>
      )}

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-8">
          {/* Informações principais em quadrados iguais lado a lado: ícone, rótulo curto e o valor em destaque. */}
          <dl className="grid auto-rows-fr grid-cols-2 gap-3 xl:grid-cols-4">
            {[
              { icone: "calendario" as const, rotulo: "Data", valor: m.data },
              { icone: "relogio" as const, rotulo: "Horário", valor: m.horario },
              { icone: "pino" as const, rotulo: "Local", valor: m.local },
              ...(semCategorias
                ? []
                : [{ icone: "cracha" as const, rotulo: "Idade mínima", valor: m.idadeMinima > 0 ? `${m.idadeMinima} anos` : "Idade livre" }]),
            ].map((d) => {
              // "Praia de Itaúna - Casarão (Rua dos Robalos)": o lugar em destaque e o endereço menor embaixo.
              const partes = d.icone === "pino" ? /^([^()]+?)\s*\(([^()]+)\)$/.exec(d.valor) : null;
              return (
                <div
                  key={d.rotulo}
                  className={cx(
                    "flex flex-col gap-2 rounded-md border bg-white p-3.5",
                    doFestival ? "border-pink-escuro/35 shadow-[0_2px_8px_rgb(199_13_94/0.08)]" : "border-linha shadow-[0_2px_8px_rgb(15_47_87/0.08)]",
                  )}
                >
                  <span
                    aria-hidden
                    className={cx("flex h-9 w-9 items-center justify-center rounded-md", doFestival ? "bg-pink-claro text-pink-escuro" : "bg-nevoa text-marinho")}
                  >
                    <Icone nome={d.icone} tamanho={20} />
                  </span>
                  <dt className={cx("text-xs font-bold uppercase tracking-wide", doFestival ? "text-pink-profundo" : "text-tinta-2")}>{d.rotulo}</dt>
                  <dd className="-mt-1.5 text-base font-bold leading-snug text-marinho">
                    {partes ? (
                      <>
                        {partes[1]}
                        <span className="block text-sm font-semibold text-tinta-2">{partes[2]}</span>
                      </>
                    ) : (
                      d.valor
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
          {m.dataISO && <AdicionarAgenda prova={provaParaAgenda(evento, m, await origemDoSite())} eventoSlug={evento.slug} modalidadeSlug={m.slug} className="-mt-4" />}

          {semCategorias ? (
            <section aria-labelledby="titulo-inscricoes" className="flex flex-col gap-3">
              <h2 id="titulo-inscricoes" className="text-4xl font-bold text-marinho">
                Inscrições
              </h2>
              <p className="text-tinta-2">
                As inscrições e as vagas desta atividade ainda vão ser divulgadas. Por enquanto, confira acima o dia, o horário e o local.
              </p>
            </section>
          ) : (
            <>
              <section aria-labelledby="titulo-categorias" className="flex flex-col gap-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <h2 id="titulo-categorias" className="text-4xl font-bold text-marinho">
                    Categorias
                  </h2>
                  {emBreve && abreEm && <span className="text-sm font-bold text-tinta-2">{textoAbertura(abreEm)}</span>}
                  {!emBreve && (
                    <span className="text-sm text-tinta-3">
                      {t.restantes} {unidadeVaga(m, t.restantes)} livres de {t.vagas}
                    </span>
                  )}
                </div>
                {destaque && destaque.minhas.length > 0 ? (
                  <>
                    <p className="text-sm text-tinta-2">Em destaque, as categorias que servem para você e seus dependentes, pela idade e pelo gênero do cadastro.</p>
                    <div className="grid gap-4 md:grid-cols-2">{destaque.minhas.map((d) => cartao(porId.get(d.id)!, d.nomes))}</div>
                    {destaque.outras.length > 0 && (
                      <details className="group flex flex-col gap-4">
                        <summary className={cx(btn("secundario"), "cursor-pointer list-none self-start [&::-webkit-details-marker]:hidden")}>
                          <span className="group-open:hidden">Ver as outras categorias ({destaque.outras.length})</span>
                          <span className="hidden group-open:inline">Esconder as outras categorias</span>
                        </summary>
                        <div className="mt-4 grid gap-4 md:grid-cols-2">{destaque.outras.map((id) => cartao(porId.get(id)!))}</div>
                      </details>
                    )}
                  </>
                ) : (
                  <>
                    {!pessoas && m.categorias.length > 2 && (
                      <p className="text-sm text-tinta-2">
                        <Link href={`/entrar?volta=${encodeURIComponent(`/eventos/${evento.slug}/${m.slug}`)}`} className="font-bold text-azul hover:underline">
                          Entre
                        </Link>{" "}
                        para ver em destaque as categorias da sua idade.
                      </p>
                    )}
                    <div className="grid gap-4 md:grid-cols-2">{m.categorias.map((c) => cartao(c))}</div>
                  </>
                )}
              </section>

              <section className="flex flex-col gap-3">
                <h2 className="text-4xl font-bold text-marinho">Regulamento</h2>
                <p className="text-tinta-2">
                  Horários de chegada, equipamentos obrigatórios, critérios de desempate e conduta são passados pela coordenação da
                  modalidade. O regulamento vale como parte do termo de responsabilidade.
                </p>
              </section>
            </>
          )}
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          {!semCategorias && (
            <>
              <div className="flex flex-col gap-3 rounded-md bg-nevoa p-5">
                <h2 className="text-lg font-bold">Documentos exigidos</h2>
                <ul className="flex flex-col gap-2 text-sm">
                  {m.documentos.map((d) => (
                    <li key={d} className="flex items-start gap-2">
                      <Icone nome="documento" tamanho={18} className="mt-0.5 shrink-0 text-azul" />
                      {d}
                    </li>
                  ))}
                </ul>
                <p className="ajuda">Você pode enviar agora ou depois, pela página Documentos.</p>
              </div>
              {m.formato !== "individual" && (
                <div className="flex flex-col gap-2 rounded-md bg-amarelo-claro p-5 text-amarelo-profundo">
                  <h2 className="flex items-center gap-2 text-lg font-bold">
                    <Icone nome="pessoas" /> {m.formato === "dupla" ? "Inscrição em dupla" : "Inscrição em equipe"}
                  </h2>
                  <p className="text-sm">
                    Quem inscreve vira {m.formato === "dupla" ? "o responsável pela dupla" : "capitão"} e convida os colegas por e-mail. A
                    inscrição é confirmada quando todos aceitarem.
                  </p>
                </div>
              )}
              <div className="flex flex-col gap-2 rounded-md border border-laranja bg-laranja-claro p-5 text-laranja-profundo">
                <h2 className="flex items-center gap-2 text-lg font-bold">
                  <Icone nome="escudo" /> Menores de idade
                </h2>
                <p className="text-sm">O responsável recebe um link por e-mail e precisa autorizar antes da confirmação.</p>
              </div>
            </>
          )}
          <p className="text-sm text-tinta-3">Dúvidas: {m.responsavel}, coordenação da modalidade.</p>
          {doFestival && (
            <Link href={`/eventos/${evento.slug}#modalidades`} className={btn("secundario")}>
              <Icone nome="seta" tamanho={18} className="rotate-180" /> Ver todas as modalidades
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
