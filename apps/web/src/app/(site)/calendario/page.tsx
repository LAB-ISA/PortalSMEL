import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BotaoSoMinhas } from "@/components/site/calendario/BotaoSoMinhas";
import { SeletorModalidade } from "@/components/site/calendario/FiltrosCalendario";
import { CarrosselEventosMes } from "@/components/site/calendario/CarrosselEventosMes";
import { eventosDoMes, MiniLogoFestival, PainelHoje, TopoCalendario } from "@/components/site/calendario/IdentidadeCalendario";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import { fotoDaPagina } from "@/lib/api/capa";
import { buscarEventos } from "@/lib/api/conteudo";
import { listarMinhasInscricoes } from "@/lib/api/inscricoes";
import { lerToken } from "@/lib/api/sessao";
import { inscricaoDaProva, minhasPorProva, soAsMinhas, type MinhaInscricaoNaProva } from "@/lib/minhasProvas";
import type { Evento } from "@/lib/tipos";
import {
  agenda,
  chaveModalidade,
  deslocarMes,
  diaDaSemana,
  diasDaSemanaCurtos,
  type ItemAgenda,
  lerFiltroAgenda,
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

/** Data de hoje em Saquarema (AAAA-MM-DD), calculada no servidor a cada pedido (chamar depois de `connection()`). */
function hojeEmSaquarema() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

function hrefCalendario(mes: MesAno, modalidade?: string, minhas?: boolean) {
  const busca = new URLSearchParams({ mes: textoMes(mes) });
  if (modalidade) busca.set("modalidade", modalidade);
  if (minhas) busca.set("minhas", "1");
  return `/calendario?${busca}`;
}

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
  const opcoesModalidade = opcoesDeModalidade(eventos);
  const { modalidade } = lerFiltroAgenda(busca, opcoesModalidade.map(([chave]) => chave));
  const hoje = hojeEmSaquarema();
  // Quem está logado vê as próprias inscrições (e as dos dependentes) marcadas, e pode filtrar só por elas.
  const token = await lerToken("usuario");
  const minhasInscricoes = token ? await listarMinhasInscricoes(token).catch(() => null) : null;
  const logado = minhasInscricoes !== null;
  const mapaMinhas = minhasPorProva(minhasInscricoes ?? []);
  const minhas = logado && busca.minhas === "1";
  const todas = minhas ? soAsMinhas(agenda(eventos, { modalidade }), mapaMinhas) : agenda(eventos, { modalidade });
  const atual = lerMes(busca.mes) ?? mesInicial(todas, hoje);
  const prefixo = `${textoMes(atual)}-`;

  // Provas por dia (inclui os dias dos meses vizinhos que aparecem na grade).
  const porDia = new Map<string, ItemAgenda[]>();
  for (const item of todas) porDia.set(item.dataISO, [...(porDia.get(item.dataISO) ?? []), item]);
  const doMes = todas.filter((i) => i.dataISO.startsWith(prefixo));
  // Legenda: o Festival com a logo dele; os outros eventos com a cor de cada um.
  const festivalNoMes = doMes.some(ehDoFestival);
  const legenda = [...new Map(doMes.filter((i) => !ehDoFestival(i)).map((i) => [i.evento, i.cor])).entries()];
  const mesDeHoje = { ano: Number(hoje.slice(0, 4)), mes: Number(hoje.slice(5, 7)) };

  return (
    <div className="flex flex-col gap-4">
      <PainelHoje provas={porDia.get(hoje) ?? []} minhas={mapaMinhas} />
      {/* Barra de navegação, como no Google Agenda, com a linha marinho embaixo (igual aos títulos de Eventos). */}
      <div className="mb-4 flex flex-wrap items-center gap-3 border-b-2 border-marinho pb-3">
        <Link
          href={hrefCalendario(mesDeHoje, modalidade, minhas)}
          className="inline-flex min-h-10 items-center rounded-md border border-linha bg-white px-4 text-sm font-semibold text-tinta hover:bg-nevoa"
        >
          Hoje
        </Link>
        <div className="flex items-center">
          <Link
            href={hrefCalendario(deslocarMes(atual, -1), modalidade, minhas)}
            aria-label="Mês anterior"
            className="flex h-10 w-10 items-center justify-center rounded-full text-tinta-2 hover:bg-nevoa"
          >
            <Icone nome="seta" tamanho={20} className="rotate-180" />
          </Link>
          <Link
            href={hrefCalendario(deslocarMes(atual, 1), modalidade, minhas)}
            aria-label="Próximo mês"
            className="flex h-10 w-10 items-center justify-center rounded-full text-tinta-2 hover:bg-nevoa"
          >
            <Icone nome="seta" tamanho={20} />
          </Link>
        </div>
        <h2 className="mr-auto text-3xl font-bold text-marinho" aria-live="polite">
          {tituloMes(atual)}
        </h2>
        {logado && <BotaoSoMinhas ligado={minhas} />}
        <SeletorModalidade
          key={`${textoMes(atual)}-${modalidade ?? ""}`}
          mes={textoMes(atual)}
          modalidade={modalidade}
          minhas={minhas}
          opcoes={opcoesModalidade.map(([valor, rotulo]) => ({ valor, rotulo }))}
        />
      </div>

      <CarrosselEventosMes key={textoMes(atual)} eventos={eventosDoMes(doMes)} mes={atual.mes} />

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
                              title={descricaoProva(p)}
                              className="flex flex-col rounded px-1.5 py-0.5 text-xs leading-tight text-white hover:brightness-110"
                              // Festival no rosa escuro dele (5,8:1 com o branco); os outros na cor do evento, escurecida.
                              style={{ backgroundColor: ehDoFestival(p) ? "var(--color-pink-escuro)" : `color-mix(in srgb, ${p.cor} 85%, black)` }}
                            >
                              <span className="truncate font-semibold">{p.titulo}</span>
                              {horaInicio(p.horario) && <span className="truncate text-[0.7rem] text-white">{horaInicio(p.horario)}</span>}
                              {inscricaoDaProva(mapaMinhas, p) && (
                                <span className="mt-0.5 inline-flex items-center gap-0.5 self-start rounded-sm bg-white px-1 text-[0.65rem] font-bold text-marinho">
                                  <Icone nome="check" tamanho={10} traco={3} /> Inscrito
                                </span>
                              )}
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

      {(festivalNoMes || legenda.length > 0) && (
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-tinta-2" aria-label="Legenda">
          {festivalNoMes && (
            <li className="flex items-center gap-2">
              <span className="flex h-5 w-7 items-center justify-center rounded-sm bg-linear-to-br from-amarelo-claro to-pink-claro" aria-hidden>
                <MiniLogoFestival className="w-5" />
              </span>
              Festival de Verão
            </li>
          )}
          {legenda.map(([evento, cor]) => (
            <li key={evento} className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: cor }} aria-hidden />
              {evento}
            </li>
          ))}
        </ul>
      )}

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
                <div className="-mt-1 mb-3 ml-[6.5rem] flex flex-wrap items-center gap-2">
                  {inscricaoDaProva(mapaMinhas, item) && <SeloInscrito inscricao={inscricaoDaProva(mapaMinhas, item)!} />}
                  <a
                    href={`/agenda/${item.eventoSlug}/${item.modalidadeSlug}`}
                    download
                    className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-azul-escuro underline underline-offset-4"
                  >
                    <Icone nome="calendario" tamanho={13} /> Adicionar ao calendário<span className="sr-only">: {item.titulo} (.ics)</span>
                  </a>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

/** "Você está inscrito · confirmada", com link para a inscrição. Ícone e texto, não só cor. */
function SeloInscrito({ inscricao, className }: { inscricao: MinhaInscricaoNaProva; className?: string }) {
  return (
    <Link
      href={inscricao.href}
      className={cx("inline-flex items-center gap-1.5 rounded-sm bg-verde-claro px-2 py-1 text-xs font-bold text-verde-escuro hover:underline", className)}
    >
      <Icone nome="check" tamanho={13} traco={2.6} /> Você está inscrito · {inscricao.situacao}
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
