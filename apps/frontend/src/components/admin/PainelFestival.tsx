import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import Link from "next/link";
import { CabecalhoAdmin, Indicador } from "@/components/admin/CabecalhoAdmin";
import { CartaoGrafico, GraficoLinha } from "@/components/admin/Graficos";
import { Icone } from "@/components/ui/Icone";
import { StatusSelo } from "@/components/ui/Selos";
import { botao, corOnda, cx } from "@/lib/estilos";
import {
  documentosAnalise,
  festival,
  inscricoesAdmin,
  inscricoesPorDia,
  listaEspera,
  modalidades,
  nomeProva,
  resumoStatus,
  totaisModalidade,
} from "@/lib/dados";
import { formatarData } from "@/lib/portal";

/**
 * Visão geral do Festival: números das inscrições, gráfico, pendências e últimas inscrições.
 * Só o Festival tem esses dados no protótipo; os outros eventos usam a VisaoGeralEvento.
 */
export function PainelFestival({ base }: { base: string }) {
  const abertas = modalidades.filter((m) => m.situacao === "aberta");
  const totais = abertas.map((m) => ({ m, t: totaisModalidade(m) }));
  const vagas = totais.reduce((s, x) => s + x.t.vagas, 0);
  const ocupadas = totais.reduce((s, x) => s + x.t.inscritos, 0);
  const totalInscricoes = resumoStatus.reduce((s, x) => s + x.total, 0);
  const ontem = inscricoesPorDia[inscricoesPorDia.length - 1];
  const paraAnalisar = documentosAnalise.filter((d) => d.status === "em_analise").length;
  const categoriasComFila = new Set(listaEspera.map((e) => e.categoriaId)).size;
  const lotadas = abertas.flatMap((m) => m.categorias.filter((c) => c.inscritos >= c.vagas).map((c) => ({ m, c })));
  const recentes = inscricoesAdmin.slice(0, 6);

  const pendencias = [
    { href: `${base}/documentos`, icone: "documento" as const, texto: `${paraAnalisar} documentos esperando análise`, detalhe: "O mais antigo chegou há 3 dias" },
    { href: `${base}/lista-de-espera`, icone: "fila" as const, texto: `${lotadas.length} categorias lotadas com fila`, detalhe: lotadas.map((x) => `${x.m.nome} ${x.c.nome}`).join(", ") },
    { href: `${base}/inscricoes`, icone: "pessoas" as const, texto: "14 equipes ainda incompletas", detalhe: "Convites sem resposta há mais de 5 dias: 4" },
    { href: `${base}/inscricoes`, icone: "escudo" as const, texto: "6 autorizações de responsável pendentes", detalhe: "Lembrete automático enviado ontem" },
  ];

  return (
    <>
      <CabecalhoAdmin
        titulo="Visão geral"
        descricao={`Inscrições até ${festival.inscricoesAte ? formatarData(festival.inscricoesAte) : ""}. Os números somam todas as modalidades abertas.`}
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

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="filtro-periodo" className="text-xs font-semibold text-tinta-3">
            Período
          </label>
          <select id="filtro-periodo" className="campo min-h-11 py-2 text-sm" defaultValue="abertura">
            <option value="abertura">Desde a abertura (17/11)</option>
            <option value="7">Últimos 7 dias</option>
            <option value="hoje">Hoje</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="filtro-modalidade" className="text-xs font-semibold text-tinta-3">
            Modalidade
          </label>
          <select id="filtro-modalidade" className="campo min-h-11 py-2 text-sm" defaultValue="todas">
            <option value="todas">Todas</option>
            {abertas.map((m) => (
              <option key={m.slug} value={m.slug}>
                {m.nome}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Indicador rotulo="Inscrições" valor={totalInscricoes.toLocaleString("pt-BR")} detalhe={`+${ontem.total} em ${ontem.dia}`} tom="bom" />
        <Indicador rotulo="Vagas ocupadas" valor={`${Math.round((ocupadas / vagas) * 100)}%`} detalhe={`${ocupadas} de ${vagas} vagas`} />
        <Indicador rotulo="Documentos para analisar" valor={String(paraAnalisar)} detalhe="Prazo de resposta: 2 dias úteis" tom="atencao" />
        <Indicador rotulo="Na lista de espera" valor={String(listaEspera.length)} detalhe={`Em ${categoriasComFila} categorias`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <CartaoGrafico
          titulo="Inscrições por dia"
          descricao="Desde a abertura, em 17/11"
          tabela={{ colunas: ["Dia", "Inscrições"], linhas: inscricoesPorDia.map((d) => [d.dia, d.total]) }}
        >
          <GraficoLinha serie="Inscrições" altura={300} dados={inscricoesPorDia.map((d) => ({ rotulo: d.dia, valor: d.total }))} />
        </CartaoGrafico>

        <section className="flex flex-col gap-4 cartao p-5">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-lg font-bold">Situação das inscrições</h2>
            <p className="text-sm text-tinta-3">{totalInscricoes} no total</p>
          </div>
          <ul className="flex flex-col gap-3">
            {resumoStatus.map((s) => {
              const pct = Math.round((s.total / totalInscricoes) * 100);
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
              const pct = Math.round((t.inscritos / t.vagas) * 100);
              const cheias = m.categorias.filter((c) => c.inscritos >= c.vagas).length;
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
                    <div className={cx("h-full rounded-full", pct >= 85 ? "bg-laranja" : "bg-turquesa")} style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="flex items-center gap-4 text-xs text-tinta-3">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-full bg-turquesa" /> Com vagas
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-full bg-laranja" /> Acima de 85%
            </span>
          </p>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-amarelo bg-amarelo-claro p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Icone nome="sino" /> Pendências da organização
          </h2>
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
        </section>
      </div>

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
                  <td className="py-3 text-tinta-2">{nomeProva(i.modalidadeSlug, i.categoriaId)}</td>
                  <td className="py-3">
                    <StatusSelo status={i.status} />
                  </td>
                  <td className="py-3 text-right tabular-nums text-tinta-3">{i.criadaEm}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
