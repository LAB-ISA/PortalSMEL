import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PainelFiltros, type OpcaoEvento } from "@/components/site/calendario/PainelFiltros";
import { CarrosselEventosMes } from "@/components/site/calendario/CarrosselEventosMes";
import { eventosDoMes, MiniLogoFestival, PainelHoje, TopoCalendario } from "@/components/site/calendario/IdentidadeCalendario";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import { fotoDaPagina } from "@/lib/api/capa";
import { buscarEventos } from "@/lib/api/conteudo";
import { listarMinhasInscricoes } from "@/lib/api/inscricoes";
import { lerToken } from "@/lib/api/sessao";
import { contagemDoEvento, hojeEmSaquarema } from "@/lib/contagem";
import { filtrarAgenda, hrefCalendario, lerFiltrosCalendario, tirarFiltro, type FiltrosCalendario } from "@/lib/filtrosCalendario";
import { inscricaoDaProva, minhasPorProva, soAsMinhas, type MinhaInscricaoNaProva } from "@/lib/minhasProvas";
import type { Evento } from "@/lib/tipos";
import {
  agenda,
  chaveModalidade,
  deslocarMes,
  diaDaSemana,
  diasDaSemanaCurtos,
  type ItemAgenda,
  lerMes,
  type MesAno,
  mesInicial,
  nomesMeses,
  horaInicio,
  tituloMes,
  semanasDoMes,
  textoMes,
} from "@/lib/portal";
import { ehDoFestival, resumoDoDia, textoDoDia } from "@/lib/temaEvento";

export const metadata: Metadata = { title: "Calendário" };

// Opções de modalidade: uma por nome, juntando eventos diferentes (ex.: "Surf" em mais de um evento).
function opcoesDeModalidade(eventos: Evento[]) {
  return [
    ...new Map(eventos.flatMap((e) => e.modalidades).map((m) => [chaveModalidade(m.nome), m.nome])).entries(),
  ].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
}

const MAX_POR_DIA = 3;

/** Como no Google Agenda: só o horário de início antes do nome (ex.: "7h Surf"). */
/** Texto completo da prova para o `title` e leitores de tela: "Surf, às 08:00, Festival de Verão, Praia de Itaúna". */
function descricaoProva(item: ItemAgenda) {
  const hora = horaInicio(item.horario);
  return [item.titulo, hora && `às ${hora}`, item.evento, item.local].filter(Boolean).join(", ");
}

async function Calendario({ searchParams }: Pick<PageProps<"/calendario">, "searchParams">) {
  const busca = await searchParams;
  await connection();
  const eventos = await buscarEventos();
  const hoje = hojeEmSaquarema();
  // Quem está logado vê as próprias inscrições (e as dos dependentes) marcadas, e pode filtrar só por elas.
  const token = await lerToken("usuario");
  const minhasInscricoes = token ? await listarMinhasInscricoes(token).catch(() => null) : null;
  const logado = minhasInscricoes !== null;
  const mapaMinhas = minhasPorProva(minhasInscricoes ?? []);
  const filtros = lerFiltrosCalendario(busca, {
    eventos: eventos.map((e) => e.slug),
    modalidades: opcoesDeModalidade(eventos).map(([chave]) => chave),
    logado,
  });
  const base = filtros.minhas ? soAsMinhas(agenda(eventos, {}), mapaMinhas) : agenda(eventos, {});
  const todas = filtrarAgenda(base, filtros);
  // Opções do painel de filtros: os eventos com prova marcada, cada um com as modalidades dele.
  const opcoesEvento: OpcaoEvento[] = eventos.flatMap((e) => {
    const amostra = agenda([e], {})[0];
    if (!amostra) return [];
    const modalidades = opcoesDeModalidade([e]).map(([valor, rotulo]) => ({ valor, rotulo }));
    return [{ slug: e.slug, nome: e.nome, cor: amostra.cor, festival: ehDoFestival(amostra), modalidades }];
  });
  const eventoEscolhido = opcoesEvento.find((e) => e.slug === filtros.evento);
  // Filtros ligados, como chips pequenos que tiram o filtro.
  const ativos = [
    eventoEscolhido && { chave: "evento" as const, rotulo: eventoEscolhido.festival ? "Festival de Verão" : eventoEscolhido.nome },
    filtros.modalidade && {
      chave: "modalidade" as const,
      rotulo: opcoesDeModalidade(eventos).find(([v]) => v === filtros.modalidade)?.[1] ?? filtros.modalidade,
    },
    filtros.minhas && { chave: "minhas" as const, rotulo: "Só as minhas inscrições" },
  ].filter((a) => !!a);
  const atual = lerMes(busca.mes) ?? mesInicial(todas, hoje);
  const prefixo = `${textoMes(atual)}-`;
  // Datas de todas as provas de cada evento (sem filtro), para a contagem regressiva.
  const datasPorEvento = new Map<string, string[]>();
  for (const i of agenda(eventos, {})) datasPorEvento.set(i.eventoSlug, [...(datasPorEvento.get(i.eventoSlug) ?? []), i.dataISO]);
  const ir = (mes: MesAno, f: FiltrosCalendario = filtros) => hrefCalendario(textoMes(mes), f);

  // Provas por dia (inclui os dias dos meses vizinhos que aparecem na grade).
  const porDia = new Map<string, ItemAgenda[]>();
  for (const item of todas) porDia.set(item.dataISO, [...(porDia.get(item.dataISO) ?? []), item]);
  const doMes = todas.filter((i) => i.dataISO.startsWith(prefixo));
  const mesDeHoje = { ano: Number(hoje.slice(0, 4)), mes: Number(hoje.slice(5, 7)) };

  return (
    <div className="flex flex-col gap-4">
      <PainelHoje provas={porDia.get(hoje) ?? []} minhas={mapaMinhas} hoje={hoje} datasPorEvento={datasPorEvento} />
      {/* Barra de navegação, como no Google Agenda, com a linha marinho embaixo (igual aos títulos de Eventos). */}
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={ir(mesDeHoje)}
          className="inline-flex min-h-10 items-center rounded-md border border-linha bg-white px-4 text-sm font-semibold text-tinta hover:bg-nevoa"
        >
          Hoje
        </Link>
        <div className="flex items-center">
          <Link
            href={ir(deslocarMes(atual, -1))}
            aria-label="Mês anterior"
            className="flex h-10 w-10 items-center justify-center rounded-full text-tinta-2 hover:bg-nevoa"
          >
            <Icone nome="seta" tamanho={20} className="rotate-180" />
          </Link>
          <Link
            href={ir(deslocarMes(atual, 1))}
            aria-label="Próximo mês"
            className="flex h-10 w-10 items-center justify-center rounded-full text-tinta-2 hover:bg-nevoa"
          >
            <Icone nome="seta" tamanho={20} />
          </Link>
        </div>
        <h2 className="mr-auto text-3xl font-bold text-marinho" aria-live="polite">
          {tituloMes(atual)}
        </h2>
        <PainelFiltros mes={textoMes(atual)} filtros={filtros} eventos={opcoesEvento} logado={logado} />
      </div>

      {ativos.length > 0 && (
        <ul aria-label="Filtros ligados" className="-mt-2 flex flex-wrap items-center gap-2">
          {ativos.map((a) => (
            <li key={a.chave}>
              <Link
                href={ir(atual, tirarFiltro(filtros, a.chave))}
                aria-label={`Tirar o filtro ${a.rotulo}`}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-nevoa py-1 pl-3 pr-2 text-sm font-semibold text-marinho hover:bg-linha"
              >
                {a.rotulo}
                <Icone nome="fechar" tamanho={13} />
              </Link>
            </li>
          ))}
          {ativos.length > 1 && (
            <li>
              <Link href={ir(atual, {})} className="inline-flex min-h-8 items-center px-1 text-sm font-semibold text-azul-escuro underline underline-offset-4">
                Limpar tudo
              </Link>
            </li>
          )}
        </ul>
      )}

      <CarrosselEventosMes key={textoMes(atual)} eventos={eventosDoMes(doMes).map((e) => ({ ...e, contagem: contagemDoEvento(datasPorEvento.get(e.slug) ?? [], hoje) }))} mes={atual.mes} />

      {/* Grade do mês. Dia com prova do Festival: fundo de verão (amarelo para rosa) e a logo do Festival. */}
      <div className="overflow-hidden rounded-md border border-linha bg-white">
        <table className="w-full table-fixed border-collapse">
          <caption className="sr-only">
            Provas de {nomesMeses[atual.mes - 1]} de {atual.ano}
          </caption>
          <thead>
            <tr>
              {diasDaSemanaCurtos.map((d) => (
                <th key={d} scope="col" className="border-b border-linha py-2 text-[0.7rem] font-semibold uppercase text-tinta-3">
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {semanasDoMes(atual.ano, atual.mes).map((semana) => (
              <tr key={semana[0].iso}>
                {semana.map((d, i) => {
                  const provas = porDia.get(d.iso) ?? [];
                  const ehHoje = d.iso === hoje;
                  const diaFestival = resumoDoDia(provas).tema === "festival";
                  return (
                    <td
                      key={d.iso}
                      className={cx(
                        "relative h-16 border-b border-linha p-1 align-top sm:h-28 sm:p-1.5",
                        i > 0 && "border-l",
                        diaFestival ? "bg-linear-to-br from-amarelo-claro to-pink-claro" : !d.doMes && "bg-nevoa/50",
                      )}
                    >
                      {provas.length > 0 && <span className="sr-only">{textoDoDia(d.iso, provas)}</span>}
                      {diaFestival && <MiniLogoFestival className="absolute left-1 top-1 hidden w-7 sm:block" />}
                      <div className="flex justify-center" aria-hidden={provas.length > 0 || undefined}>
                        <span
                          className={cx(
                            "flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold",
                            ehHoje ? "bg-azul text-white" : diaFestival ? "bg-white font-bold text-pink-profundo" : d.doMes ? "text-tinta" : "text-tinta-3",
                          )}
                          aria-current={ehHoje ? "date" : undefined}
                        >
                          {d.dia}
                        </span>
                      </div>
                      {/* Celular: só um ponto por prova. */}
                      {provas.length > 0 && (
                        <div className="mt-1 flex flex-wrap justify-center gap-1 sm:hidden" aria-hidden>
                          {provas.map((p) => (
                            <span key={p.href} className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: p.cor }} />
                          ))}
                        </div>
                      )}
                      {/* Computador: etiquetas coloridas, como os eventos do Google Agenda. */}
                      <ul className="mt-1 hidden flex-col gap-0.5 sm:flex">
                        {provas.slice(0, MAX_POR_DIA).map((p) => (
                          <li key={p.href}>
                            <Link
                              href={p.href}
                              title={inscricaoDaProva(mapaMinhas, p) ? `${descricaoProva(p)}. Você está inscrito` : descricaoProva(p)}
                              className="flex flex-col rounded px-1.5 py-0.5 text-xs leading-tight text-white hover:brightness-110"
                              // Festival no rosa escuro dele (5,8:1 com o branco); os outros na cor do evento, escurecida.
                              style={{ backgroundColor: ehDoFestival(p) ? "var(--color-pink-escuro)" : `color-mix(in srgb, ${p.cor} 85%, black)` }}
                            >
                              {/* Inscrito: só um sinal de certo no fim da linha do nome; o nome é que corta com reticências. */}
                              <span className="flex min-w-0 items-center gap-1">
                                <span className="truncate font-semibold">{p.titulo}</span>
                                {inscricaoDaProva(mapaMinhas, p) && (
                                  <span
                                    aria-hidden
                                    className="ml-auto flex size-3.5 shrink-0 items-center justify-center rounded-full bg-white"
                                    style={{ color: ehDoFestival(p) ? "var(--color-pink-escuro)" : `color-mix(in srgb, ${p.cor} 85%, black)` }}
                                  >
                                    <Icone nome="check" tamanho={10} traco={3.4} />
                                  </span>
                                )}
                              </span>
                              {horaInicio(p.horario) && <span className="truncate text-[0.7rem] text-white">{horaInicio(p.horario)}</span>}
                              <span className="sr-only">
                                , {p.evento}, {p.local}
                                {inscricaoDaProva(mapaMinhas, p) && `, você está inscrito, ${inscricaoDaProva(mapaMinhas, p)!.situacao}`}
                              </span>
                            </Link>
                          </li>
                        ))}
                        {provas.length > MAX_POR_DIA && (
                          <li className="px-1.5 text-xs font-semibold text-tinta-2">+{provas.length - MAX_POR_DIA} mais</li>
                        )}
                      </ul>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Lista do mês, só no celular, onde a grade mostra apenas pontos. */}
      <section aria-label={`Provas de ${nomesMeses[atual.mes - 1]}`} className="mt-4 sm:hidden">
        {doMes.length === 0 ? (
          <p className="text-sm text-tinta-3">Nenhuma prova neste mês. Use as setas para ver os outros meses.</p>
        ) : (
          <ol className="divide-y divide-linha border-y border-linha">
            {doMes.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="flex items-center gap-4 py-3">
                  <span className="flex w-10 shrink-0 flex-col items-center leading-none">
                    <span className="font-placar text-2xl font-bold text-marinho">{Number(item.dataISO.slice(8))}</span>
                    <span className="text-xs text-tinta-3">{diasDaSemanaCurtos[diaDaSemana(item.dataISO)]}</span>
                  </span>
                  {ehDoFestival(item) ? (
                    <MiniLogoFestival className="w-8" />
                  ) : (
                    <span className="mx-3.5 h-8 w-1 shrink-0 rounded-full" style={{ backgroundColor: item.cor }} aria-hidden />
                  )}
                  <span className="flex min-w-0 flex-col">
                    <span className="font-semibold text-tinta">{item.titulo}</span>
                    {horaInicio(item.horario) && <span className="text-sm text-tinta-2">Às {horaInicio(item.horario)}</span>}
                    <span className="truncate text-sm text-tinta-3">
                      {ehDoFestival(item) ? "Festival de Verão" : item.evento}, {item.local}
                    </span>
                  </span>
                </Link>
                {inscricaoDaProva(mapaMinhas, item) && <SeloInscrito inscricao={inscricaoDaProva(mapaMinhas, item)!} className="-mt-1 mb-3 ml-[6.5rem]" />}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

/** "Inscrito · confirmada", com link para a inscrição. Ícone e texto, não só cor. */
function SeloInscrito({ inscricao, className }: { inscricao: MinhaInscricaoNaProva; className?: string }) {
  return (
    <Link
      href={inscricao.href}
      className={cx("inline-flex items-center gap-1.5 rounded-sm bg-verde-claro px-2 py-1 text-xs font-bold text-verde-escuro hover:underline", className)}
    >
      <Icone nome="check" tamanho={13} traco={2.6} /> Inscrito · {inscricao.situacao}
    </Link>
  );
}

export default async function PaginaCalendario(props: PageProps<"/calendario">) {
  await connection();
  const [foto, eventos] = await Promise.all([fotoDaPagina("calendario"), buscarEventos()]);
  const hoje = hojeEmSaquarema();
  return (
    <>
      <TopoCalendario foto={foto} provasDeHoje={agenda(eventos, {}).filter((i) => i.dataISO === hoje)} />
      <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-4 sm:px-6">
        <Suspense fallback={<p className="text-tinta-3">Carregando o calendário…</p>}>
          <Calendario searchParams={props.searchParams} />
        </Suspense>
      </div>
    </>
  );
}
