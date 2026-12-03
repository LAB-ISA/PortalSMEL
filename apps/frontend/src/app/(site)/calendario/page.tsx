import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FiltrosCalendario } from "@/components/site/calendario/FiltrosCalendario";
import { Icone } from "@/components/ui/Icone";
import { TopoPagina } from "@/components/ui/Topo";
import { eventos } from "@/lib/dados";
import {
  agenda,
  agruparAgendaPorMes,
  chaveModalidade,
  diaDaSemana,
  diasDaSemanaCurtos,
  lerFiltroAgenda,
  nomesMeses,
  provasPorMes,
} from "@/lib/portal";

export const metadata: Metadata = { title: "Calendário" };

// Opções de modalidade: uma por nome, juntando eventos diferentes (ex.: "Surf" em mais de um evento).
const opcoesModalidade = [
  ...new Map(eventos.flatMap((e) => e.modalidades).map((m) => [chaveModalidade(m.nome), m.nome])).entries(),
].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));

async function Agenda({ searchParams }: Pick<PageProps<"/calendario">, "searchParams">) {
  const filtro = lerFiltroAgenda(await searchParams, opcoesModalidade.map(([chave]) => chave));
  const itens = agenda(eventos, filtro);
  const grupos = agruparAgendaPorMes(itens);
  const contagem = provasPorMes(eventos, filtro.modalidade);

  // No seletor, cada mês mostra quantas provas tem; assim ninguém escolhe um mês vazio sem saber.
  const meses = nomesMeses.map((nome, i) => ({
    valor: i + 1,
    rotulo: contagem[i + 1] > 0 ? `${nome} (${contagem[i + 1]})` : nome,
  }));

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4 border-b border-linha pb-6 sm:flex-row sm:items-end sm:justify-between">
        <FiltrosCalendario
          key={`${filtro.mes ?? ""}-${filtro.modalidade ?? ""}`}
          mes={filtro.mes}
          modalidade={filtro.modalidade}
          meses={meses}
          modalidades={opcoesModalidade.map(([valor, rotulo]) => ({ valor, rotulo }))}
        />
        <p className="text-sm text-tinta-3" aria-live="polite">
          {itens.length} {itens.length === 1 ? "prova" : "provas"}
        </p>
      </div>

      {itens.length === 0 ? (
        <div className="flex flex-col items-start gap-2 py-6">
          <p className="font-placar text-3xl font-bold text-marinho">
            {filtro.mes && !filtro.modalidade ? `Nenhuma prova em ${nomesMeses[filtro.mes - 1]}.` : "Nenhuma prova para esse filtro."}
          </p>
          <Link href="/calendario" className="inline-flex min-h-11 items-center font-semibold text-azul hover:underline">
            Ver o calendário completo
          </Link>
        </div>
      ) : (
        grupos.map((grupo) => {
          const [nomeMes, ano] = grupo.titulo.split(" de ");
          return (
            <section key={grupo.id} aria-labelledby={grupo.id} className="flex flex-col">
              <h2 id={grupo.id} className="mb-2 text-3xl font-bold capitalize text-marinho">
                {nomeMes} <span className="font-semibold text-tinta-3">{ano}</span>
              </h2>
              <ol className="divide-y divide-linha border-t border-linha">
                {grupo.itens.map((item) => {
                  const dia = Number(item.dataISO.split("-")[2]);
                  return (
                    <li key={item.href}>
                      <Link href={item.href} className="group flex items-center gap-6 py-5">
                        <span className="flex w-12 shrink-0 flex-col items-center leading-none">
                          <span className="font-placar text-4xl font-bold tabular-nums text-marinho">{dia}</span>
                          <span className="mt-1 text-xs capitalize text-tinta-3">{diasDaSemanaCurtos[diaDaSemana(item.dataISO)]}</span>
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="text-lg font-semibold text-tinta group-hover:text-marinho group-hover:underline">{item.titulo}</span>
                          <span className="text-sm text-tinta-3">
                            {item.evento}, {item.local}
                          </span>
                        </span>
                        <Icone nome="seta" tamanho={18} className="shrink-0 text-linha transition-colors group-hover:text-marinho" />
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
        subtitulo="Todas as provas e eventos da Secretaria, por data."
        trilha={[{ href: "/", rotulo: "Início" }]}
      />
      <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        <Suspense fallback={<p className="text-tinta-3">Carregando o calendário…</p>}>
          <Agenda searchParams={props.searchParams} />
        </Suspense>
      </div>
    </>
  );
}
