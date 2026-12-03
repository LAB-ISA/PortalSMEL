import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icone } from "@/components/ui/Icone";
import { TopoPagina } from "@/components/ui/Topo";
import { cx } from "@/lib/estilos";
import { eventos } from "@/lib/dados";
import {
  agenda,
  agruparAgendaPorMes,
  chaveModalidade,
  diaDaSemana,
  diasDaSemanaCurtos,
  type FiltroAgenda,
  type GrupoAgenda,
  gradeDoMes,
  lerFiltroAgenda,
  nomesMeses,
  provasPorMes,
} from "@/lib/portal";

export const metadata: Metadata = { title: "Calendário" };

// Opções de modalidade: uma por nome, juntando eventos diferentes (ex.: "Surf" em mais de um evento).
const opcoesModalidade = [
  ...new Map(eventos.flatMap((e) => e.modalidades).map((m) => [chaveModalidade(m.nome), m.nome])).entries(),
].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));

function hrefFiltro(filtro: FiltroAgenda) {
  const busca = new URLSearchParams();
  if (filtro.mes) busca.set("mes", String(filtro.mes));
  if (filtro.modalidade) busca.set("modalidade", filtro.modalidade);
  const texto = busca.toString();
  return texto ? `/calendario?${texto}` : "/calendario";
}

const idProva = (dataISO: string, i: number) => `prova-${dataISO}-${i}`;

/** Régua dos 12 meses: cada mês mostra quantas provas tem; o mês escolhido fica em marinho. */
function ReguaMeses({ filtro }: { filtro: FiltroAgenda }) {
  const contagem = provasPorMes(eventos, filtro.modalidade);
  return (
    <nav aria-label="Filtrar por mês" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-placar text-2xl font-bold text-marinho">Meses</span>
        {filtro.mes && (
          <Link href={hrefFiltro({ modalidade: filtro.modalidade })} className="text-sm font-semibold text-azul hover:underline">
            Ver o ano todo
          </Link>
        )}
      </div>
      <ol className="grid grid-cols-4 gap-px overflow-hidden rounded-md border border-linha bg-linha sm:grid-cols-6 lg:grid-cols-12">
        {nomesMeses.map((nome, i) => {
          const mes = i + 1;
          const ativo = filtro.mes === mes;
          const total = contagem[mes];
          return (
            <li key={nome} className="bg-white">
              <Link
                href={hrefFiltro({ ...filtro, mes: ativo ? undefined : mes })}
                aria-current={ativo ? "true" : undefined}
                className={cx(
                  "flex h-full flex-col items-center gap-0.5 px-1 py-3 transition-colors",
                  ativo ? "bg-marinho text-white" : total > 0 ? "text-marinho hover:bg-nevoa" : "text-tinta-3 hover:bg-nevoa",
                )}
              >
                <span className="font-placar text-xl font-bold capitalize leading-none">{nome.slice(0, 3)}</span>
                <span className={cx("text-xs", ativo ? "text-white/80" : total > 0 ? "font-semibold text-verde-escuro" : "")}>
                  {total > 0 ? `${total} ${total === 1 ? "prova" : "provas"}` : "sem provas"}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function FiltroModalidade({ filtro }: { filtro: FiltroAgenda }) {
  const opcoes: [string | undefined, string][] = [[undefined, "Todas"], ...opcoesModalidade];
  return (
    <nav aria-label="Filtrar por modalidade" className="flex flex-col gap-3">
      <span className="font-placar text-2xl font-bold text-marinho">Modalidade</span>
      <div className="flex flex-wrap gap-2">
        {opcoes.map(([chave, nome]) => {
          const ativo = filtro.modalidade === chave;
          return (
            <Link
              key={chave ?? "todas"}
              href={hrefFiltro({ mes: filtro.mes, modalidade: chave })}
              aria-current={ativo ? "true" : undefined}
              className={cx(
                "inline-flex min-h-10 items-center rounded-md border px-3.5 text-sm font-semibold transition-colors",
                ativo ? "border-marinho bg-marinho text-white" : "border-linha bg-white text-tinta-2 hover:border-marinho hover:text-marinho",
              )}
            >
              {nome}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** Folha do mês, como num calendário de parede: os dias com prova ficam marcados e levam à prova na lista. */
function FolhaDoMes({ grupo, indiceInicial }: { grupo: GrupoAgenda; indiceInicial: number }) {
  const [ano, mes] = grupo.itens[0].dataISO.split("-").map(Number);
  const diasComProva = new Map<number, number>();
  grupo.itens.forEach((item, i) => {
    const dia = Number(item.dataISO.split("-")[2]);
    if (!diasComProva.has(dia)) diasComProva.set(dia, indiceInicial + i);
  });

  return (
    <table className="w-full table-fixed border-collapse text-center text-sm">
      <caption className="sr-only">Dias com prova em {grupo.titulo}</caption>
      <thead>
        <tr>
          {diasDaSemanaCurtos.map((d) => (
            <th key={d} scope="col" className="pb-2 text-xs font-semibold capitalize text-tinta-3">
              {d.charAt(0)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {gradeDoMes(ano, mes).map((semana, s) => (
          <tr key={s}>
            {semana.map((dia, d) => {
              const prova = dia ? diasComProva.get(dia) : undefined;
              return (
                <td key={d} className="p-0.5">
                  {dia === null ? null : prova !== undefined ? (
                    <a
                      href={`#${idProva(grupo.itens[prova - indiceInicial].dataISO, prova)}`}
                      className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-marinho font-bold text-white transition-colors hover:bg-azul"
                    >
                      {dia}
                    </a>
                  ) : (
                    <span className={cx("mx-auto flex h-9 w-9 items-center justify-center rounded-full", d === 0 ? "text-tinta-3" : "text-tinta-2")}>
                      {dia}
                    </span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

async function Agenda({ searchParams }: Pick<PageProps<"/calendario">, "searchParams">) {
  const filtro = lerFiltroAgenda(await searchParams, opcoesModalidade.map(([chave]) => chave));
  const itens = agenda(eventos, filtro);
  const grupos = agruparAgendaPorMes(itens);
  let indice = 0;

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-8">
        <ReguaMeses filtro={filtro} />
        <FiltroModalidade filtro={filtro} />
      </div>

      {itens.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-md border border-dashed border-linha bg-nevoa p-8">
          <p className="font-placar text-3xl font-bold text-marinho">
            {filtro.mes && !filtro.modalidade ? `Nenhuma prova em ${nomesMeses[filtro.mes - 1]}.` : "Nenhuma prova para esse filtro."}
          </p>
          <p className="text-tinta-2">Os meses com provas aparecem em verde na régua acima.</p>
          <Link href="/calendario" className="inline-flex min-h-11 items-center gap-1 font-semibold text-azul hover:underline">
            Ver o calendário completo
          </Link>
        </div>
      ) : (
        grupos.map((grupo) => {
          const inicio = indice;
          indice += grupo.itens.length;
          const [nomeMes, ano] = grupo.titulo.split(" de ");
          return (
            <section key={grupo.id} aria-labelledby={grupo.id} className="grid gap-6 border-t-4 border-marinho pt-5 lg:grid-cols-[17rem_1fr] lg:gap-10">
              <div className="flex flex-col gap-5 lg:sticky lg:top-28 lg:self-start">
                <h2 id={grupo.id} className="flex items-baseline gap-2 text-5xl font-bold capitalize leading-none text-marinho">
                  {nomeMes}
                  <span className="text-3xl text-tinta-3">{ano}</span>
                </h2>
                <p className="-mt-3 text-sm text-tinta-3">
                  {grupo.itens.length} {grupo.itens.length === 1 ? "prova" : "provas"}
                </p>
                <div className="hidden sm:block">
                  <FolhaDoMes grupo={grupo} indiceInicial={inicio} />
                </div>
              </div>

              <ol className="flex flex-col divide-y divide-linha border-y border-linha">
                {grupo.itens.map((item, i) => {
                  const dia = Number(item.dataISO.split("-")[2]);
                  const semana = diasDaSemanaCurtos[diaDaSemana(item.dataISO)];
                  return (
                    <li key={item.href} id={idProva(item.dataISO, inicio + i)} className="scroll-mt-28 target:bg-amarelo-claro">
                      <Link href={item.href} className="group grid grid-cols-[4.5rem_1fr_auto] items-center gap-5 py-5 pr-2 transition-colors hover:bg-nevoa">
                        <span className="flex flex-col items-center rounded-md border border-linha bg-white py-2 leading-none">
                          <span className="font-placar text-4xl font-bold tabular-nums text-marinho">{dia}</span>
                          <span className="mt-1 text-xs font-semibold capitalize text-tinta-3">{semana}</span>
                        </span>
                        <span className="flex min-w-0 flex-col gap-1">
                          <span className="font-placar text-3xl font-bold leading-none text-marinho group-hover:underline">{item.titulo}</span>
                          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-tinta-2">
                            <span className="rounded-sm bg-azul-claro px-2 py-0.5 text-xs font-bold text-azul-escuro">{item.evento}</span>
                            <span className="flex items-center gap-1">
                              <Icone nome="pino" tamanho={14} className="text-tinta-3" /> {item.local}
                            </span>
                          </span>
                        </span>
                        <Icone nome="seta" tamanho={20} className="text-tinta-3 transition-colors group-hover:text-marinho" />
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })
      )}
    </div>
  );
}

export default function PaginaCalendario(props: PageProps<"/calendario">) {
  return (
    <>
      <TopoPagina
        titulo="Calendário"
        subtitulo="Todas as provas e eventos da Secretaria, por data. Escolha um mês ou uma modalidade."
        trilha={[{ href: "/", rotulo: "Início" }]}
      />
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <Suspense fallback={<p className="text-tinta-3">Carregando o calendário…</p>}>
          <Agenda searchParams={props.searchParams} />
        </Suspense>
      </div>
    </>
  );
}
