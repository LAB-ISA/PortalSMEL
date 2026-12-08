import type {
  DashboardEventoResumo,
  Evento,
  InscricaoPainelItem,
  RelatorioEventoAdmin,
} from "@festival-de-verao/shared-types";
import Link from "next/link";
import { CabecalhoAdmin, Indicador } from "@/components/admin/CabecalhoAdmin";
import { CartaoGrafico, GraficoLinha } from "@/components/admin/Graficos";
import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import { Icone } from "@/components/ui/Icone";
import { StatusSelo } from "@/components/ui/Selos";
import { botao, corOnda, cx } from "@/lib/estilos";
import { totaisModalidade } from "@/lib/portal";

function formatarDia(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("pt-BR");
}

export function PainelFestival({
  evento,
  base,
  resumo,
  relatorio,
  inscricoes,
  documentosPendentes,
}: {
  evento: Evento;
  base: string;
  resumo: DashboardEventoResumo;
  relatorio: RelatorioEventoAdmin;
  inscricoes: InscricaoPainelItem[];
  documentosPendentes: number;
}) {
  const abertas = evento.modalidades.filter((m) => m.situacao === "aberta");
  const totais = abertas.map((m) => ({ m, t: totaisModalidade(m) }));
  const vagas = resumo.totalVagasOfertadas;
  const ocupadas = resumo.vagasOcupadas;
  const taxaOcupacao = vagas > 0 ? Math.round((ocupadas / vagas) * 100) : 0;
  const totalInscricoes = relatorio.totalInscricoes;
  const ultimoDia = relatorio.inscricoesPorDia[relatorio.inscricoesPorDia.length - 1];
  const naFila = resumo.porStatus.lista_espera ?? 0;
  const lotadas = abertas.flatMap((m) => m.categorias.filter((c) => c.vagas > 0 && c.inscritos >= c.vagas).map((c) => ({ m, c })));
  const recentes = [...inscricoes].sort((a, b) => b.criadaEm.localeCompare(a.criadaEm)).slice(0, 6);

  const pendencias = [
    ...(documentosPendentes > 0
      ? [
          {
            href: `${base}/documentos`,
            icone: "documento" as const,
            texto: `${documentosPendentes} ${documentosPendentes === 1 ? "documento esperando análise" : "documentos esperando análise"}`,
            detalhe: "Confira e aprove ou recuse com motivo",
          },
        ]
      : []),
    ...(naFila > 0
      ? [
          {
            href: `${base}/lista-de-espera`,
            icone: "fila" as const,
            texto: `${naFila} ${naFila === 1 ? "inscrição na lista de espera" : "inscrições na lista de espera"}`,
            detalhe: lotadas.length ? lotadas.map((x) => `${x.m.nome} · ${x.c.nome}`).slice(0, 3).join(", ") : "Fila ordenada por chegada",
          },
        ]
      : []),
    ...(resumo.pendenteDocumentosMaisDe3Dias > 0
      ? [
          {
            href: `${base}/inscricoes`,
            icone: "alerta" as const,
            texto: `${resumo.pendenteDocumentosMaisDe3Dias} pendentes de documento há +3 dias`,
            detalhe: "Acompanhe na tabela de inscrições",
          },
        ]
      : []),
  ];

  return (
    <>
      <CabecalhoAdmin
        titulo="Visão geral"
        descricao={`${evento.nome} ${evento.edicao} · ${evento.periodo}. Números reais consolidados da API.`}
        acoes={
          <>
            <Link href={`${base}/relatorios`} className={botao("secundario", "sm")}>
              <Icone nome="grafico" tamanho={16} /> Relatórios
            </Link>
            <Link href={`${base}/modalidades/nova`} className={botao("principal", "sm")}>
              <Icone nome="mais" tamanho={16} /> Nova modalidade
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Indicador
          rotulo="Inscrições"
          valor={totalInscricoes.toLocaleString("pt-BR")}
          detalhe={ultimoDia ? `+${ultimoDia.total} em ${ultimoDia.dia}` : "Sem inscrições no período"}
          tom="bom"
        />
        <Indicador rotulo="Vagas ocupadas" valor={`${taxaOcupacao}%`} detalhe={`${ocupadas} de ${vagas} vagas`} />
        <Indicador
          rotulo="Documentos para analisar"
          valor={String(documentosPendentes)}
          detalhe="Prazo de resposta: 2 dias úteis"
          tom={documentosPendentes > 0 ? "atencao" : undefined}
        />
        <Indicador rotulo="Na lista de espera" valor={String(naFila)} detalhe={`${lotadas.length} categorias lotadas`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <CartaoGrafico
          titulo="Inscrições por dia"
          descricao={evento.periodo}
          tabela={{ colunas: ["Dia", "Inscrições"], linhas: relatorio.inscricoesPorDia.map((d) => [d.dia, d.total]) }}
        >
          {relatorio.inscricoesPorDia.length > 0 ? (
            <GraficoLinha serie="Inscrições" altura={300} dados={relatorio.inscricoesPorDia.map((d) => ({ rotulo: d.dia, valor: d.total }))} />
          ) : (
            <p className="py-12 text-center text-sm text-tinta-3">Ainda não há inscrições registradas por dia.</p>
          )}
        </CartaoGrafico>

        <section className="flex flex-col gap-4 cartao p-5">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-lg font-bold">Situação das inscrições</h2>
            <p className="text-sm text-tinta-3">{totalInscricoes} no total</p>
          </div>
          {relatorio.resumoStatus.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {relatorio.resumoStatus.map((s) => {
                const pct = totalInscricoes > 0 ? Math.round((s.total / totalInscricoes) * 100) : 0;
                return (
                  <li key={s.status} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <StatusSelo status={s.status} />
                      <span className="text-sm tabular-nums">
                        <strong>{s.total}</strong> <span className="text-tinta-3">· {pct}%</span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#efebe5]">
                      <div className="h-full rounded-full bg-grafico-1" style={{ width: `${Math.max(pct, 1)}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-tinta-3">Nenhuma inscrição registrada ainda.</p>
          )}
          <Link href={`${base}/inscricoes`} className="mt-auto inline-flex min-h-11 items-center gap-1 text-sm font-bold text-azul hover:underline">
            Ver inscrições <Icone nome="seta" tamanho={16} />
          </Link>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <section className="flex flex-col gap-4 cartao p-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-lg font-bold">Ocupação por modalidade</h2>
              <p className="text-sm text-tinta-3">Vagas preenchidas somando todas as categorias</p>
            </div>
            <Link href={`${base}/categorias`} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-azul hover:underline">
              Ajustar vagas <Icone nome="seta" tamanho={16} />
            </Link>
          </div>
          <ul className="flex flex-col gap-4">
            {totais.map(({ m, t }) => {
              const pct = t.vagas > 0 ? Math.round((t.inscritos / t.vagas) * 100) : 0;
              const cheias = m.categorias.filter((c) => c.vagas > 0 && c.inscritos >= c.vagas).length;
              return (
                <li key={m.slug} className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5">
                  <span className={cx("row-span-2 flex h-10 w-10 items-center justify-center rounded-xl", corOnda[m.cor].faixa, m.cor === "roxo" ? "text-white" : "text-tinta")}>
                    <PictogramaModalidade modalidade={m} tamanho={20} />
                  </span>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                    <span className="font-bold">
                      {m.nome}
                      {cheias > 0 && (
                        <span className="ml-2 rounded-full bg-areia px-2 py-0.5 text-xs font-semibold text-tinta-2">
                          {cheias} {cheias === 1 ? "categoria lotada" : "categorias lotadas"}
                        </span>
                      )}
                    </span>
                    <span className="tabular-nums text-tinta-3">
                      {t.inscritos}/{t.vagas} · <strong className="text-tinta">{pct}%</strong>
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#efebe5]">
                    <div className={cx("h-full rounded-full", pct >= 85 ? "bg-laranja" : "bg-turquesa")} style={{ width: `${Math.min(pct, 100)}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-amarelo bg-amarelo-claro p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Icone nome="sino" /> Pendências da organização
          </h2>
          {pendencias.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {pendencias.map((p) => (
                <li key={p.texto}>
                  <Link href={p.href} className="flex items-start gap-3 rounded-2xl bg-white p-3 hover:ring-2 hover:ring-azul">
                    <Icone nome={p.icone} tamanho={20} className="mt-0.5 shrink-0 text-azul" />
                    <span className="flex flex-1 flex-col">
                      <span className="text-sm font-bold">{p.texto}</span>
                      <span className="text-xs text-tinta-3">{p.detalhe}</span>
                    </span>
                    <Icone nome="seta" tamanho={16} className="mt-1 shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl bg-white p-4 text-sm text-tinta-2">Nenhuma pendência no momento.</p>
          )}
        </section>
      </div>

      {recentes.length > 0 && (
        <section className="flex flex-col gap-4 cartao p-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-lg font-bold">Últimas inscrições</h2>
            <Link href={`${base}/inscricoes`} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-azul hover:underline">
              Ver todas <Icone nome="seta" tamanho={16} />
            </Link>
          </div>
          <div tabIndex={0} role="region" aria-label="Últimas inscrições (role para o lado)" className="relative -mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-linha text-left text-tinta-3">
                  <th scope="col" className="py-2 font-semibold">Protocolo</th>
                  <th scope="col" className="py-2 font-semibold">Atleta</th>
                  <th scope="col" className="py-2 font-semibold">Prova</th>
                  <th scope="col" className="py-2 font-semibold">Situação</th>
                  <th scope="col" className="py-2 text-right font-semibold">Data</th>
                </tr>
              </thead>
              <tbody>
                {recentes.map((i) => (
                  <tr key={i.id} className="border-b border-linha last:border-0">
                    <td className="whitespace-nowrap py-3 pr-3 font-semibold tabular-nums">{i.protocolo}</td>
                    <td className="py-3">{i.atleta}</td>
                    <td className="py-3 text-tinta-2">{`${i.modalidadeNome} · ${i.categoriaNome}`}</td>
                    <td className="py-3">
                      <StatusSelo status={i.status} />
                    </td>
                    <td className="py-3 text-right tabular-nums text-tinta-3">{formatarDia(i.criadaEm)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
